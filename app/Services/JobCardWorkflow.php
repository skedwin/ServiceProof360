<?php

namespace App\Services;

use App\Models\JobCard;
use App\Models\ServiceApproval;
use App\Models\ServiceTicket;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class JobCardWorkflow
{
    /** @var array<string, list<string>> */
    private array $transitions = [
        'assigned' => ['on_site', 'cancelled'],
        'on_site' => ['verified', 'blocked', 'cancelled'],
        'verified' => ['in_progress', 'blocked', 'cancelled'],
        'in_progress' => ['evidence_complete', 'cancelled'],
        'evidence_complete' => ['awaiting_user', 'cancelled'],
        'awaiting_user' => ['awaiting_ict', 'rejected'],
        'awaiting_ict' => ['closed', 'rejected'],
        'rejected' => ['in_progress', 'cancelled'],
        'blocked' => ['on_site', 'cancelled'],
        'closed' => [],
        'cancelled' => [],
    ];

    public function __construct(
        private readonly AssetVerificationService $verifier
    ) {}

    public function transition(JobCard $job, string $to, array $payload = []): JobCard
    {
        $from = $job->status;

        if (! in_array($to, $this->transitions[$from] ?? [], true)) {
            throw ValidationException::withMessages([
                'status' => ["Cannot transition job card from [{$from}] to [{$to}]."],
            ]);
        }

        return DB::transaction(function () use ($job, $to, $payload) {
            match ($to) {
                'on_site' => $this->markOnSite($job),
                'verified' => $this->markVerified($job),
                'blocked' => $this->markBlocked($job, $payload),
                'in_progress' => $this->markInProgress($job, $payload),
                'evidence_complete' => $this->markEvidenceComplete($job),
                'awaiting_user' => $this->submitForUserApproval($job),
                'awaiting_ict' => $this->approveAsUser($job, $payload),
                'closed' => $this->approveAsIct($job, $payload),
                'rejected' => $this->reject($job, $payload),
                'cancelled' => $job->update(['status' => 'cancelled']),
                default => $job->update(['status' => $to]),
            };

            return $job->fresh(['asset', 'contract', 'technician', 'ticket', 'evidences', 'approvals']);
        });
    }

    private function markOnSite(JobCard $job): void
    {
        $job->update([
            'status' => 'on_site',
            'started_at' => $job->started_at ?: now(),
            'service_date' => $job->service_date ?: now()->toDateString(),
        ]);

        $job->ticket?->update(['status' => 'in_progress']);
    }

    private function markVerified(JobCard $job): void
    {
        $result = $this->verifier->verify($job->asset()->with(['location', 'contracts'])->firstOrFail());

        if ($result['color'] === 'red') {
            $job->update([
                'status' => 'blocked',
                'verification_status' => $result['status'],
                'verification_color' => $result['color'],
                'verification_checks' => $result['checks'],
                'contract_id' => $result['contract']?->id,
                'rejection_reason' => 'Asset verification failed (not covered / not found).',
            ]);

            return;
        }

        $job->update([
            'status' => 'verified',
            'verification_status' => $result['status'],
            'verification_color' => $result['color'],
            'verification_checks' => $result['checks'],
            'contract_id' => $result['contract']?->id ?? $job->contract_id,
        ]);
    }

    private function markBlocked(JobCard $job, array $payload): void
    {
        $job->update([
            'status' => 'blocked',
            'rejection_reason' => $payload['reason'] ?? 'Job blocked pending review.',
        ]);
    }

    private function markInProgress(JobCard $job, array $payload): void
    {
        $job->update([
            'status' => 'in_progress',
            'work_performed' => $payload['work_performed'] ?? $job->work_performed,
            'findings' => $payload['findings'] ?? $job->findings,
            'recommendations' => $payload['recommendations'] ?? $job->recommendations,
            'parts_replaced' => $payload['parts_replaced'] ?? $job->parts_replaced,
        ]);
    }

    private function markEvidenceComplete(JobCard $job): void
    {
        $before = $job->evidences()->where('type', 'before')->count();
        $after = $job->evidences()->where('type', 'after')->count();

        if ($before < 1 || $after < 1) {
            throw ValidationException::withMessages([
                'evidence' => ['At least one before and one after photo are required.'],
            ]);
        }

        if (! filled($job->work_performed)) {
            throw ValidationException::withMessages([
                'work_performed' => ['Work performed is required before submitting evidence.'],
            ]);
        }

        $job->update(['status' => 'evidence_complete']);
    }

    private function submitForUserApproval(JobCard $job): void
    {
        ServiceApproval::updateOrCreate(
            ['job_card_id' => $job->id, 'role' => 'end_user'],
            ['status' => 'pending', 'acted_at' => null]
        );

        ServiceApproval::updateOrCreate(
            ['job_card_id' => $job->id, 'role' => 'ict_officer'],
            ['status' => 'pending', 'acted_at' => null]
        );

        $job->update(['status' => 'awaiting_user']);
    }

    private function approveAsUser(JobCard $job, array $payload): void
    {
        if (($payload['decision'] ?? 'approved') === 'rejected') {
            $this->reject($job, array_merge($payload, ['from_role' => 'end_user']));

            return;
        }

        ServiceApproval::updateOrCreate(
            ['job_card_id' => $job->id, 'role' => 'end_user'],
            [
                'status' => 'approved',
                'approver_id' => $payload['approver_id'] ?? null,
                'approver_name' => $payload['approver_name'] ?? null,
                'approver_designation' => $payload['approver_designation'] ?? null,
                'comments' => $payload['comments'] ?? null,
                'signature_data' => $payload['signature_data'] ?? null,
                'acted_at' => now(),
            ]
        );

        $job->update(['status' => 'awaiting_ict']);
    }

    private function approveAsIct(JobCard $job, array $payload): void
    {
        if (($payload['decision'] ?? 'approved') === 'rejected') {
            $this->reject($job, array_merge($payload, ['from_role' => 'ict_officer']));

            return;
        }

        $userApproval = $job->approvals()->where('role', 'end_user')->where('status', 'approved')->first();
        if (! $userApproval) {
            throw ValidationException::withMessages([
                'approval' => ['End-user approval is required before ICT approval.'],
            ]);
        }

        ServiceApproval::updateOrCreate(
            ['job_card_id' => $job->id, 'role' => 'ict_officer'],
            [
                'status' => 'approved',
                'approver_id' => $payload['approver_id'] ?? null,
                'approver_name' => $payload['approver_name'] ?? null,
                'approver_designation' => $payload['approver_designation'] ?? 'ICT Officer',
                'comments' => $payload['comments'] ?? null,
                'signature_data' => $payload['signature_data'] ?? null,
                'acted_at' => now(),
            ]
        );

        $job->update([
            'status' => 'closed',
            'completed_at' => now(),
            'rejection_reason' => null,
        ]);

        $job->ticket?->update([
            'status' => 'closed',
            'resolved_at' => now(),
        ]);
    }

    private function reject(JobCard $job, array $payload): void
    {
        $role = $payload['from_role'] ?? ($job->status === 'awaiting_ict' ? 'ict_officer' : 'end_user');

        ServiceApproval::updateOrCreate(
            ['job_card_id' => $job->id, 'role' => $role],
            [
                'status' => 'rejected',
                'approver_id' => $payload['approver_id'] ?? null,
                'approver_name' => $payload['approver_name'] ?? null,
                'approver_designation' => $payload['approver_designation'] ?? null,
                'comments' => $payload['comments'] ?? null,
                'signature_data' => $payload['signature_data'] ?? null,
                'acted_at' => now(),
            ]
        );

        $job->update([
            'status' => 'rejected',
            'rejection_reason' => $payload['comments'] ?? $payload['reason'] ?? 'Rejected during approval.',
        ]);

        $job->ticket?->update(['status' => 'in_progress']);
    }

    public function createFromTicket(ServiceTicket $ticket, ?int $technicianId = null): JobCard
    {
        if (! $ticket->asset_id) {
            throw ValidationException::withMessages([
                'asset_id' => ['A ticket must be linked to an asset before creating a job card.'],
            ]);
        }

        if ($ticket->jobCard) {
            return $ticket->jobCard;
        }

        $techId = $technicianId ?: $ticket->assigned_to;

        $job = JobCard::create([
            'organization_id' => $ticket->organization_id,
            'service_ticket_id' => $ticket->id,
            'asset_id' => $ticket->asset_id,
            'contract_id' => $ticket->contract_id,
            'technician_id' => $techId,
            'job_number' => $this->nextJobNumber($ticket->organization_id),
            'status' => 'assigned',
            'service_date' => now()->toDateString(),
        ]);

        if ($techId && in_array($ticket->status, ['open', 'assigned'], true)) {
            $ticket->update([
                'status' => 'assigned',
                'assigned_to' => $techId,
                'assigned_at' => $ticket->assigned_at ?: now(),
            ]);
        }

        return $job;
    }

    public function assignTechnician(JobCard $job, int $technicianId): JobCard
    {
        if (in_array($job->status, ['closed', 'cancelled'], true)) {
            throw ValidationException::withMessages([
                'technician_id' => ['Closed or cancelled job cards cannot be reassigned.'],
            ]);
        }

        $job->update(['technician_id' => $technicianId]);

        $ticket = $job->ticket;
        if ($ticket && ! in_array($ticket->status, ['closed', 'resolved', 'cancelled'], true)) {
            $ticket->update([
                'assigned_to' => $technicianId,
                'assigned_at' => now(),
                'status' => $ticket->status === 'open' ? 'assigned' : $ticket->status,
            ]);
        }

        return $job->fresh(['technician', 'ticket', 'asset']);
    }

    public function nextTicketNumber(int $organizationId): string
    {
        $count = ServiceTicket::withTrashed()->where('organization_id', $organizationId)->count() + 1;

        return 'TKT-'.now()->format('Y').'-'.str_pad((string) $count, 4, '0', STR_PAD_LEFT);
    }

    public function nextJobNumber(int $organizationId): string
    {
        $count = JobCard::withTrashed()->where('organization_id', $organizationId)->count() + 1;

        return 'JOB-'.now()->format('Y').'-'.str_pad((string) $count, 4, '0', STR_PAD_LEFT);
    }
}
