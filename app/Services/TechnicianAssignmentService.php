<?php

namespace App\Services;

use App\Models\JobCard;
use App\Models\ServiceTicket;
use App\Models\User;
use Illuminate\Support\Collection;

class TechnicianAssignmentService
{
    /** Job statuses that count toward open workload. */
    public const OPEN_JOB_STATUSES = [
        'assigned',
        'on_site',
        'verified',
        'in_progress',
        'evidence_complete',
        'awaiting_user',
        'awaiting_ict',
        'blocked',
        'rejected',
    ];

    /**
     * @return Collection<int, array{id:int,name:string,email:string,open_jobs:int,open_tickets:int}>
     */
    public function listWithWorkload(?int $organizationId): Collection
    {
        $technicians = User::query()
            ->when($organizationId, fn ($q) => $q->where('organization_id', $organizationId))
            ->role(['Technician'])
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name', 'email']);

        if ($technicians->isEmpty()) {
            return collect();
        }

        $ids = $technicians->pluck('id');

        $jobCounts = JobCard::query()
            ->when($organizationId, fn ($q) => $q->where('organization_id', $organizationId))
            ->whereIn('technician_id', $ids)
            ->whereIn('status', self::OPEN_JOB_STATUSES)
            ->selectRaw('technician_id, COUNT(*) as aggregate')
            ->groupBy('technician_id')
            ->pluck('aggregate', 'technician_id');

        $ticketCounts = ServiceTicket::query()
            ->when($organizationId, fn ($q) => $q->where('organization_id', $organizationId))
            ->whereIn('assigned_to', $ids)
            ->whereNotIn('status', ['closed', 'resolved', 'cancelled'])
            ->selectRaw('assigned_to, COUNT(*) as aggregate')
            ->groupBy('assigned_to')
            ->pluck('aggregate', 'assigned_to');

        return $technicians->map(fn (User $user) => [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'open_jobs' => (int) ($jobCounts[$user->id] ?? 0),
            'open_tickets' => (int) ($ticketCounts[$user->id] ?? 0),
        ])->values();
    }

    /**
     * Pick the technician with the fewest open jobs (then tickets, then id).
     */
    public function pickLeastLoaded(?int $organizationId): ?int
    {
        $ranked = $this->listWithWorkload($organizationId)
            ->sortBy([
                ['open_jobs', 'asc'],
                ['open_tickets', 'asc'],
                ['id', 'asc'],
            ])
            ->values();

        return $ranked->first()['id'] ?? null;
    }

    /**
     * Resolve a technician id from manual selection or auto (least workload).
     */
    public function resolve(?int $organizationId, ?int $technicianId = null, bool $auto = false): ?int
    {
        if ($technicianId) {
            $exists = User::query()
                ->when($organizationId, fn ($q) => $q->where('organization_id', $organizationId))
                ->whereKey($technicianId)
                ->where('is_active', true)
                ->exists();

            return $exists ? $technicianId : null;
        }

        if ($auto) {
            return $this->pickLeastLoaded($organizationId);
        }

        return null;
    }
}
