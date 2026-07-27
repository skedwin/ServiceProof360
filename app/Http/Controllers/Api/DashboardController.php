<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Asset;
use App\Models\Contract;
use App\Models\Invoice;
use App\Models\JobCard;
use App\Models\MaintenanceSchedule;
use App\Models\ServiceTicket;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $assetsQuery = Asset::query();
        $contractsQuery = Contract::query()->forVendorUser();
        $ticketsQuery = ServiceTicket::query()->forVendorUser();
        $jobsQuery = JobCard::query()->forVendorUser();

        return response()->json([
            'stats' => [
                'assets_total' => (clone $assetsQuery)->count(),
                'assets_active' => (clone $assetsQuery)->where('status', 'active')->count(),
                'contracts_active' => (clone $contractsQuery)->where('status', 'active')->count(),
                'contracts_expiring' => (clone $contractsQuery)
                    ->where('status', 'active')
                    ->whereDate('end_date', '<=', now()->addDays(30))
                    ->whereDate('end_date', '>=', now())
                    ->count(),
                'pending_maintenance' => (clone $ticketsQuery)
                    ->whereIn('status', ['open', 'assigned', 'in_progress'])
                    ->count(),
                'assets_serviced_mtd' => (clone $jobsQuery)
                    ->where('status', 'closed')
                    ->whereMonth('completed_at', now()->month)
                    ->whereYear('completed_at', now()->year)
                    ->count(),
                'open_tickets' => (clone $ticketsQuery)->whereIn('status', ['open', 'assigned', 'in_progress'])->count(),
                'pending_approvals' => (clone $jobsQuery)->whereIn('status', ['awaiting_user', 'awaiting_ict'])->count(),
                'sla_compliance' => $this->slaCompliancePercent(clone $ticketsQuery),
                'invoices_pending' => Invoice::query()
                    ->forVendorUser()
                    ->whereIn('status', ['submitted', 'under_validation', 'validated'])
                    ->count(),
                'pm_due' => MaintenanceSchedule::query()
                    ->where('status', 'active')
                    ->whereDate('next_due_date', '<=', now())
                    ->count(),
                'sla_breached' => (clone $ticketsQuery)
                    ->whereNotIn('status', ['closed', 'resolved', 'cancelled'])
                    ->whereNotNull('due_at')
                    ->where('due_at', '<', now())
                    ->count(),
            ],
            'recent_assets' => (clone $assetsQuery)
                ->with(['category:id,name', 'location:id,name'])
                ->latest()
                ->limit(8)
                ->get()
                ->map(fn (Asset $asset) => [
                    'id' => $asset->id,
                    'asset_tag' => $asset->asset_tag,
                    'serial_number' => $asset->serial_number,
                    'model' => $asset->model,
                    'category' => $asset->category?->name,
                    'location' => $asset->location?->name,
                    'status' => $asset->status,
                ]),
            'recent_contracts' => (clone $contractsQuery)
                ->with(['vendor:id,name'])
                ->latest()
                ->limit(5)
                ->get()
                ->map(fn (Contract $contract) => [
                    'id' => $contract->id,
                    'contract_number' => $contract->contract_number,
                    'vendor' => $contract->vendor?->name,
                    'status' => $contract->status,
                    'end_date' => $contract->end_date?->toDateString(),
                ]),
            'recent_tickets' => (clone $ticketsQuery)
                ->with(['asset:id,asset_tag', 'assignee:id,name'])
                ->latest()
                ->limit(5)
                ->get()
                ->map(fn (ServiceTicket $ticket) => [
                    'id' => $ticket->id,
                    'ticket_number' => $ticket->ticket_number,
                    'title' => $ticket->title,
                    'priority' => $ticket->priority,
                    'status' => $ticket->status,
                    'asset' => $ticket->asset?->asset_tag,
                    'assignee' => $ticket->assignee?->name,
                ]),
            'sla_alerts' => (clone $ticketsQuery)
                ->with(['asset:id,asset_tag', 'assignee:id,name'])
                ->whereNotNull('due_at')
                ->whereNotIn('status', ['closed', 'resolved', 'cancelled'])
                ->where('due_at', '<=', now()->addHours(4))
                ->orderBy('due_at')
                ->limit(8)
                ->get()
                ->map(function (ServiceTicket $ticket) {
                    $breached = $ticket->due_at?->isPast();

                    return [
                        'id' => $ticket->id,
                        'ticket_number' => $ticket->ticket_number,
                        'title' => $ticket->title,
                        'asset' => $ticket->asset?->asset_tag,
                        'assignee' => $ticket->assignee?->name,
                        'due_at' => $ticket->due_at?->timezone(config('app.timezone'))->format('j M Y, H:i'),
                        'hours_remaining' => $ticket->due_at
                            ? (int) round(now()->diffInHours($ticket->due_at, false))
                            : null,
                        'sla_status' => $breached ? 'breached' : 'due_soon',
                        'sla_label' => $breached ? 'SLA Breached' : 'Due Soon',
                    ];
                }),
            'my_open_jobs' => (clone $jobsQuery)
                ->with(['asset:id,asset_tag', 'ticket:id,ticket_number,title'])
                ->where('technician_id', $request->user()->id)
                ->whereNotIn('status', ['closed', 'cancelled'])
                ->latest()
                ->limit(5)
                ->get()
                ->map(fn (JobCard $job) => [
                    'id' => $job->id,
                    'job_number' => $job->job_number,
                    'status' => $job->status,
                    'asset' => $job->asset?->asset_tag,
                    'ticket' => $job->ticket?->ticket_number,
                    'title' => $job->ticket?->title,
                ]),
        ]);
    }

    /**
     * % of tickets with a due date that are not currently breached (open) or were closed on time.
     */
    private function slaCompliancePercent($ticketsQuery): float
    {
        $withDue = (clone $ticketsQuery)->whereNotNull('due_at');
        $total = (clone $withDue)->count();
        if ($total === 0) {
            return 100.0;
        }

        $breachedOpen = (clone $withDue)
            ->whereNotIn('status', ['closed', 'resolved', 'cancelled'])
            ->where('due_at', '<', now())
            ->count();

        $breachedClosed = (clone $withDue)
            ->whereIn('status', ['closed', 'resolved'])
            ->whereColumn('resolved_at', '>', 'due_at')
            ->count();

        $compliant = $total - $breachedOpen - $breachedClosed;

        return round(max(0, $compliant) / $total * 100, 1);
    }
}
