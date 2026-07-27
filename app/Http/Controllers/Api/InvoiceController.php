<?php

namespace App\Http\Controllers\Api;

use App\Support\Tenant;
use App\Http\Controllers\Controller;
use App\Models\Invoice;
use App\Models\JobCard;
use App\Services\InvoiceValidator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class InvoiceController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $orgId = Tenant::id();

        $invoices = Invoice::query()
            ->with(['vendor:id,name', 'contract:id,contract_number'])
            ->withCount('lines')
            ->forVendorUser()
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->string('status')))
            ->when($request->filled('search'), function ($q) use ($request) {
                $term = '%'.$request->string('search').'%';
                $q->where('invoice_number', 'like', $term);
            })
            ->latest()
            ->paginate((int) $request->integer('per_page', 20));

        return response()->json($invoices);
    }

    public function billableJobs(Request $request, InvoiceValidator $validator): JsonResponse
    {
        $orgId = Tenant::id();
        $vendorId = $request->filled('vendor_id') ? (int) $request->integer('vendor_id') : null;

        $jobs = $validator->billableJobs($orgId, $vendorId)->map(fn (JobCard $job) => [
            'id' => $job->id,
            'job_number' => $job->job_number,
            'completed_at' => $job->completed_at?->toDateTimeString(),
            'asset' => $job->asset?->only(['id', 'asset_tag', 'serial_number']),
            'contract_id' => $job->contract_id,
            'contract_number' => $job->contract?->contract_number,
            'vendor_id' => $job->contract?->vendor_id,
            'verification_color' => $job->verification_color,
        ]);

        return response()->json(['data' => $jobs]);
    }

    public function store(Request $request): JsonResponse
    {
        $orgId = Tenant::id();

        $data = $request->validate([
            'vendor_id' => [
                'required',
                Rule::exists('vendors', 'id')->where(fn ($q) => $q->where('organization_id', $orgId)),
            ],
            'contract_id' => [
                'nullable',
                Rule::exists('contracts', 'id')->where(fn ($q) => $q->where('organization_id', $orgId)),
            ],
            'invoice_date' => ['required', 'date'],
            'currency' => ['nullable', 'string', 'size:3'],
            'lines' => ['required', 'array', 'min:1'],
            'lines.*.job_card_id' => [
                'required',
                Rule::exists('job_cards', 'id')->where(fn ($q) => $q->where('organization_id', $orgId)->where('status', 'closed')),
            ],
            'lines.*.amount' => ['required', 'numeric', 'min:0'],
            'lines.*.description' => ['nullable', 'string', 'max:255'],
            'submit' => ['sometimes', 'boolean'],
        ]);

        $invoice = DB::transaction(function () use ($data, $orgId, $request) {
            $amount = collect($data['lines'])->sum(fn ($line) => (float) $line['amount']);
            $invoiceDate = \Carbon\Carbon::parse($data['invoice_date'])->startOfDay();

            $jobIds = collect($data['lines'])->pluck('job_card_id')->unique()->values();
            $jobs = JobCard::query()
                ->with('contract:id,vendor_id,contract_number')
                ->where('organization_id', $orgId)
                ->whereIn('id', $jobIds)
                ->get();

            $wrongVendor = $jobs->first(function (JobCard $job) use ($data) {
                return $job->contract?->vendor_id
                    && (int) $job->contract->vendor_id !== (int) $data['vendor_id'];
            });

            if ($wrongVendor) {
                throw ValidationException::withMessages([
                    'lines' => ['Selected job cards must belong to the chosen vendor\'s contract.'],
                ]);
            }

            $contractId = $data['contract_id'] ?? null;
            if (! $contractId) {
                // Prefer the single shared contract; otherwise the most common one on the lines.
                $ranked = $jobs->pluck('contract_id')->filter()->countBy()->sortDesc();
                $contractId = $ranked->keys()->first();
            }

            $invoice = Invoice::create([
                'organization_id' => $orgId,
                'vendor_id' => $data['vendor_id'],
                'contract_id' => $contractId,
                'submitted_by' => $request->user()->id,
                'invoice_number' => Invoice::nextNumber($orgId),
                'invoice_date' => $invoiceDate->toDateString(),
                'due_date' => $invoiceDate->copy()->addDays(60)->toDateString(),
                'amount' => $amount,
                'currency' => $data['currency'] ?? 'KES',
                'status' => $request->boolean('submit') ? 'submitted' : 'draft',
                'submitted_at' => $request->boolean('submit') ? now() : null,
            ]);

            foreach ($data['lines'] as $line) {
                $job = $jobs->firstWhere('id', (int) $line['job_card_id'])
                    ?: JobCard::find($line['job_card_id']);
                $invoice->lines()->create([
                    'job_card_id' => $line['job_card_id'],
                    'amount' => $line['amount'],
                    'description' => $line['description'] ?? ($job?->job_number.' service'),
                ]);
            }

            return $invoice;
        });

        return response()->json([
            'message' => 'Invoice created successfully.',
            'invoice' => $invoice->load(['vendor', 'contract', 'lines.jobCard.asset']),
        ], 201);
    }

    public function show(Request $request, Invoice $invoice): JsonResponse
    {
        $this->authorizeOrg($request, $invoice);

        $invoice->load([
            'vendor',
            'contract',
            'submitter:id,name',
            'validator:id,name',
            'lines.jobCard.asset',
            'lines.jobCard.contract:id,contract_number,vendor_id',
            'lines.jobCard.approvals',
        ]);

        // Backfill contract for invoices created before auto-assignment.
        $invoice->syncContractFromLines();

        return response()->json(['invoice' => $invoice->fresh([
            'vendor',
            'contract',
            'submitter:id,name',
            'validator:id,name',
            'lines.jobCard.asset',
            'lines.jobCard.contract:id,contract_number,vendor_id',
            'lines.jobCard.approvals',
        ])]);
    }

    public function submit(Request $request, Invoice $invoice): JsonResponse
    {
        $this->authorizeOrg($request, $invoice);

        if (! in_array($invoice->status, ['draft', 'disputed'], true)) {
            throw ValidationException::withMessages([
                'status' => ['Only draft or disputed invoices can be submitted.'],
            ]);
        }

        $invoice->update([
            'status' => 'submitted',
            'submitted_by' => $request->user()->id,
            'submitted_at' => now(),
            'dispute_reason' => null,
        ]);

        return response()->json([
            'message' => 'Invoice submitted for validation.',
            'invoice' => $invoice->fresh(['vendor', 'lines.jobCard.asset']),
        ]);
    }

    public function validateInvoice(Request $request, Invoice $invoice, InvoiceValidator $validator): JsonResponse
    {
        $this->authorizeOrg($request, $invoice);

        if (! in_array($invoice->status, ['submitted', 'under_validation', 'disputed'], true)) {
            throw ValidationException::withMessages([
                'status' => ['Invoice must be submitted before validation.'],
            ]);
        }

        $invoice->update(['status' => 'under_validation']);

        $result = $validator->validate($invoice->fresh(['lines.jobCard.approvals', 'lines.jobCard.asset', 'lines.jobCard.contract']));

        $invoice->update([
            'validation_checks' => $result['checks'],
            'validation_notes' => $request->input('notes'),
            'validated_by' => $request->user()->id,
            'validated_at' => now(),
            'status' => $result['passed'] ? 'validated' : 'disputed',
            'dispute_reason' => $result['passed'] ? null : 'Failed automated validation checks.',
        ]);

        return response()->json([
            'message' => $result['passed']
                ? 'Invoice validated successfully.'
                : 'Invoice disputed — validation checks failed.',
            'passed' => $result['passed'],
            'checks' => $result['checks'],
            'invoice' => $invoice->fresh(['vendor', 'lines.jobCard.asset', 'validator:id,name']),
        ]);
    }

    public function approvePayment(Request $request, Invoice $invoice): JsonResponse
    {
        $this->authorizeOrg($request, $invoice);

        if ($invoice->status !== 'validated') {
            throw ValidationException::withMessages([
                'status' => ['Only validated invoices can be approved for payment.'],
            ]);
        }

        $invoice->update([
            'status' => 'payment_approved',
            'validated_by' => $invoice->validated_by ?: $request->user()->id,
        ]);

        return response()->json([
            'message' => 'Invoice approved for payment.',
            'invoice' => $invoice->fresh(['vendor', 'lines.jobCard.asset']),
        ]);
    }

    public function dispute(Request $request, Invoice $invoice): JsonResponse
    {
        $this->authorizeOrg($request, $invoice);

        $data = $request->validate([
            'reason' => ['required', 'string'],
        ]);

        $invoice->update([
            'status' => 'disputed',
            'dispute_reason' => $data['reason'],
            'validated_by' => $request->user()->id,
            'validated_at' => now(),
        ]);

        return response()->json([
            'message' => 'Invoice marked as disputed.',
            'invoice' => $invoice->fresh(['vendor', 'lines.jobCard.asset']),
        ]);
    }

    private function authorizeOrg(Request $request, Invoice $invoice): void
    {
        $orgId = Tenant::id();
        if ($orgId && $invoice->organization_id !== $orgId) {
            abort(404);
        }

        $invoice->assertAccessibleToCurrentUser();
    }
}
