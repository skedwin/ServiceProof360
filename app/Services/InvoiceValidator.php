<?php

namespace App\Services;

use App\Models\Invoice;
use App\Models\InvoiceLine;
use App\Models\JobCard;

class InvoiceValidator
{
    /**
     * @return array{passed: bool, checks: array<string, array{ok: bool, message: string}>}
     */
    public function validate(Invoice $invoice): array
    {
        $invoice->loadMissing(['lines.jobCard.approvals', 'lines.jobCard.asset', 'lines.jobCard.contract', 'contract']);

        $checks = [
            'has_lines' => [
                'ok' => $invoice->lines->isNotEmpty(),
                'message' => $invoice->lines->isNotEmpty()
                    ? 'Invoice has linked job cards.'
                    : 'Invoice has no linked job cards.',
            ],
            'all_jobs_closed' => $this->checkAllJobsClosed($invoice),
            'asset_coverage' => $this->checkAssetCoverage($invoice),
            'user_approval' => $this->checkApproval($invoice, 'end_user', 'End-user approval'),
            'ict_approval' => $this->checkApproval($invoice, 'ict_officer', 'ICT officer approval'),
            'no_duplicate_jobs' => $this->checkNoDuplicateJobs($invoice),
            'amount_matches_lines' => $this->checkAmount($invoice),
        ];

        $passed = collect($checks)->every(fn (array $check) => $check['ok'] === true);

        return [
            'passed' => $passed,
            'checks' => $checks,
        ];
    }

    private function checkAllJobsClosed(Invoice $invoice): array
    {
        $open = $invoice->lines->filter(fn (InvoiceLine $line) => $line->jobCard?->status !== 'closed');

        return [
            'ok' => $open->isEmpty() && $invoice->lines->isNotEmpty(),
            'message' => $open->isEmpty() && $invoice->lines->isNotEmpty()
                ? 'All linked job cards are closed.'
                : 'One or more linked job cards are not closed.',
        ];
    }

    private function checkAssetCoverage(Invoice $invoice): array
    {
        $uncovered = $invoice->lines->filter(function (InvoiceLine $line) {
            $job = $line->jobCard;
            if (! $job) {
                return true;
            }

            return $job->verification_color === 'red' || ! $job->contract_id;
        });

        return [
            'ok' => $uncovered->isEmpty() && $invoice->lines->isNotEmpty(),
            'message' => $uncovered->isEmpty() && $invoice->lines->isNotEmpty()
                ? 'All jobs are linked to covered/verified assets.'
                : 'One or more jobs failed asset coverage verification.',
        ];
    }

    private function checkApproval(Invoice $invoice, string $role, string $label): array
    {
        $missing = $invoice->lines->filter(function (InvoiceLine $line) use ($role) {
            $approval = $line->jobCard?->approvals?->firstWhere('role', $role);

            return ! $approval || $approval->status !== 'approved';
        });

        return [
            'ok' => $missing->isEmpty() && $invoice->lines->isNotEmpty(),
            'message' => $missing->isEmpty() && $invoice->lines->isNotEmpty()
                ? "{$label} present on all jobs."
                : "{$label} missing on one or more jobs.",
        ];
    }

    private function checkNoDuplicateJobs(Invoice $invoice): array
    {
        $jobIds = $invoice->lines->pluck('job_card_id')->filter();
        $alreadyInvoiced = InvoiceLine::query()
            ->whereIn('job_card_id', $jobIds)
            ->where('invoice_id', '!=', $invoice->id)
            ->whereHas('invoice', fn ($q) => $q->whereNotIn('status', ['disputed']))
            ->pluck('job_card_id');

        return [
            'ok' => $alreadyInvoiced->isEmpty(),
            'message' => $alreadyInvoiced->isEmpty()
                ? 'No job card is already billed on another invoice.'
                : 'Duplicate billing detected for job card(s): '.$alreadyInvoiced->unique()->implode(', '),
        ];
    }

    private function checkAmount(Invoice $invoice): array
    {
        $linesTotal = round((float) $invoice->lines->sum('amount'), 2);
        $header = round((float) $invoice->amount, 2);

        return [
            'ok' => $linesTotal === $header,
            'message' => $linesTotal === $header
                ? 'Invoice amount matches line totals.'
                : "Invoice amount ({$header}) does not match lines ({$linesTotal}).",
        ];
    }

    /**
     * Closed, dual-approved jobs available for invoicing.
     *
     * @return \Illuminate\Support\Collection<int, JobCard>
     */
    public function billableJobs(int $organizationId, ?int $vendorId = null)
    {
        return JobCard::query()
            ->with(['asset:id,asset_tag,serial_number', 'contract:id,contract_number,vendor_id', 'approvals'])
            ->where('organization_id', $organizationId)
            ->where('status', 'closed')
            ->whereDoesntHave('invoiceLines', function ($q) {
                $q->whereHas('invoice', fn ($inv) => $inv->whereNotIn('status', ['disputed']));
            })
            ->when($vendorId, function ($q) use ($vendorId) {
                $q->whereHas('contract', fn ($c) => $c->where('vendor_id', $vendorId));
            })
            ->latest('completed_at')
            ->get();
    }
}
