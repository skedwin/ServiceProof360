<?php

namespace App\Http\Controllers\Api;

use App\Support\Tenant;
use App\Http\Controllers\Controller;
use App\Models\Asset;
use App\Models\Contract;
use App\Models\Invoice;
use App\Models\JobCard;
use App\Models\ServiceTicket;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ReportController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $orgId = Tenant::id();

        $tickets = ServiceTicket::query()->when($orgId, fn ($q) => $q->where('organization_id', $orgId));
        $jobs = JobCard::query()->when($orgId, fn ($q) => $q->where('organization_id', $orgId));
        $assets = Asset::query()->when($orgId, fn ($q) => $q->where('organization_id', $orgId));
        $contracts = Contract::query()->when($orgId, fn ($q) => $q->where('organization_id', $orgId));
        $invoices = Invoice::query()->when($orgId, fn ($q) => $q->where('organization_id', $orgId));

        $coveredAssetIds = DB::table('contract_assets')
            ->join('contracts', 'contracts.id', '=', 'contract_assets.contract_id')
            ->when($orgId, fn ($q) => $q->where('contracts.organization_id', $orgId))
            ->where('contracts.status', 'active')
            ->whereDate('contracts.start_date', '<=', now())
            ->whereDate('contracts.end_date', '>=', now())
            ->distinct()
            ->count('contract_assets.asset_id');

        $closedJobs = (clone $jobs)->where('status', 'closed')->count();
        $verifiedGreen = (clone $jobs)->where('verification_color', 'green')->count();
        $verifiedTotal = (clone $jobs)->whereNotNull('verification_color')->count();

        return response()->json([
            'summary' => [
                'assets_total' => (clone $assets)->count(),
                'assets_covered' => $coveredAssetIds,
                'contracts_active' => (clone $contracts)->where('status', 'active')->count(),
                'tickets_open' => (clone $tickets)->whereIn('status', ['open', 'assigned', 'in_progress'])->count(),
                'tickets_closed' => (clone $tickets)->whereIn('status', ['closed', 'resolved'])->count(),
                'jobs_closed' => $closedJobs,
                'jobs_blocked' => (clone $jobs)->where('status', 'blocked')->count(),
                'verification_pass_rate' => $verifiedTotal
                    ? round(($verifiedGreen / $verifiedTotal) * 100, 1)
                    : 100,
                'invoices_validated' => (clone $invoices)->whereIn('status', ['validated', 'payment_approved'])->count(),
                'invoices_disputed' => (clone $invoices)->where('status', 'disputed')->count(),
                'maintenance_cost_mtd' => (float) (clone $invoices)
                    ->whereIn('status', ['validated', 'payment_approved'])
                    ->whereMonth('invoice_date', now()->month)
                    ->whereYear('invoice_date', now()->year)
                    ->sum('amount'),
            ],
            'tickets_by_priority' => (clone $tickets)
                ->select('priority', DB::raw('count(*) as total'))
                ->groupBy('priority')
                ->pluck('total', 'priority'),
            'jobs_by_status' => (clone $jobs)
                ->select('status', DB::raw('count(*) as total'))
                ->groupBy('status')
                ->pluck('total', 'status'),
            'vendor_performance' => Contract::query()
                ->with('vendor:id,name')
                ->when($orgId, fn ($q) => $q->where('organization_id', $orgId))
                ->withCount('assets')
                ->get()
                ->map(function (Contract $contract) use ($orgId) {
                    $closed = JobCard::query()
                        ->when($orgId, fn ($q) => $q->where('organization_id', $orgId))
                        ->where('contract_id', $contract->id)
                        ->where('status', 'closed')
                        ->count();

                    $blocked = JobCard::query()
                        ->when($orgId, fn ($q) => $q->where('organization_id', $orgId))
                        ->where('contract_id', $contract->id)
                        ->where('status', 'blocked')
                        ->count();

                    return [
                        'contract_number' => $contract->contract_number,
                        'vendor' => $contract->vendor?->name,
                        'assets_covered' => $contract->assets_count,
                        'jobs_closed' => $closed,
                        'jobs_blocked' => $blocked,
                        'status' => $contract->status,
                        'end_date' => $contract->end_date?->toDateString(),
                    ];
                }),
            'recent_services' => (clone $jobs)
                ->with(['asset:id,asset_tag', 'technician:id,name'])
                ->where('status', 'closed')
                ->latest('completed_at')
                ->limit(10)
                ->get()
                ->map(fn (JobCard $job) => [
                    'id' => $job->id,
                    'job_number' => $job->job_number,
                    'asset' => $job->asset?->asset_tag,
                    'technician' => $job->technician?->name,
                    'completed_at' => $job->completed_at?->toDateTimeString(),
                    'verification_color' => $job->verification_color,
                ]),
        ]);
    }
}
