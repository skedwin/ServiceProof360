<?php

namespace App\Services;

use App\Models\Asset;
use App\Models\MaintenanceSchedule;
use App\Models\ServiceTicket;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class PreventiveMaintenanceService
{
    public function __construct(
        private readonly JobCardWorkflow $workflow,
        private readonly TechnicianAssignmentService $assignment
    ) {}

    public static function intervalForFrequency(string $frequency): int
    {
        return match ($frequency) {
            'monthly' => 1,
            'quarterly' => 3,
            'biannual' => 6,
            'annual' => 12,
            default => 1,
        };
    }

    /**
     * Generate PM tickets (+ job cards) for due schedules (optionally force one schedule).
     *
     * @return Collection<int, ServiceTicket>
     */
    public function generateDue(
        ?int $organizationId = null,
        ?MaintenanceSchedule $only = null,
        ?int $technicianId = null,
        bool $forceAuto = false
    ): Collection {
        $query = MaintenanceSchedule::query()
            ->with(['asset', 'contract', 'defaultTechnician'])
            ->where('status', 'active')
            ->whereDate('next_due_date', '<=', now());

        if ($organizationId) {
            $query->where('organization_id', $organizationId);
        }

        if ($only) {
            $query->whereKey($only->id);
        }

        $created = collect();

        foreach ($query->get() as $schedule) {
            $tickets = $this->generateForSchedule($schedule, false, $technicianId, $forceAuto);
            $created = $created->merge($tickets);
        }

        return $created;
    }

    /**
     * @return Collection<int, ServiceTicket>
     */
    public function generateForSchedule(
        MaintenanceSchedule $schedule,
        bool $advanceEvenIfFuture = false,
        ?int $technicianId = null,
        bool $forceAuto = false
    ): Collection {
        if ($schedule->status !== 'active') {
            return collect();
        }

        if (! $advanceEvenIfFuture && $schedule->next_due_date?->isFuture()) {
            return collect();
        }

        return DB::transaction(function () use ($schedule, $technicianId, $forceAuto) {
            $assets = $this->resolveAssets($schedule);
            $tickets = collect();

            foreach ($assets as $asset) {
                $exists = ServiceTicket::query()
                    ->where('organization_id', $schedule->organization_id)
                    ->where('asset_id', $asset->id)
                    ->where('type', 'preventive')
                    ->whereDate('created_at', now()->toDateString())
                    ->where('title', 'like', '%'.$schedule->title.'%')
                    ->exists();

                if ($exists) {
                    continue;
                }

                // Re-pick per ticket so a batch balances across technicians.
                $techId = $this->resolveTechnicianForTicket($schedule, $technicianId, $forceAuto);

                $ticket = ServiceTicket::create([
                    'organization_id' => $schedule->organization_id,
                    'asset_id' => $asset->id,
                    'contract_id' => $schedule->contract_id ?: $asset->activeContract()?->id,
                    'reported_by' => $schedule->created_by,
                    'assigned_to' => $techId,
                    'ticket_number' => $this->workflow->nextTicketNumber($schedule->organization_id),
                    'type' => 'preventive',
                    'priority' => 'medium',
                    'status' => $techId ? 'assigned' : 'open',
                    'title' => 'PM: '.$schedule->title.' — '.$asset->asset_tag,
                    'description' => $schedule->notes ?: 'Scheduled preventive maintenance.',
                    'fault_category' => 'Preventive',
                    'due_at' => $schedule->next_due_date?->endOfDay(),
                    'assigned_at' => $techId ? now() : null,
                ]);

                if ($techId) {
                    $this->workflow->createFromTicket($ticket, $techId);
                }

                $tickets->push($ticket->fresh([
                    'asset:id,asset_tag',
                    'assignee:id,name',
                    'jobCard:id,service_ticket_id,job_number,status,technician_id',
                ]));
            }

            $months = $schedule->interval_months ?: self::intervalForFrequency($schedule->frequency);
            $schedule->update([
                'last_generated_at' => now()->toDateString(),
                'next_due_date' => $schedule->next_due_date?->copy()->addMonths($months)->toDateString()
                    ?? now()->addMonths($months)->toDateString(),
            ]);

            return $tickets;
        });
    }

    /**
     * @return Collection<int, Asset>
     */
    private function resolveAssets(MaintenanceSchedule $schedule): Collection
    {
        if ($schedule->asset_id) {
            return collect([$schedule->asset])->filter();
        }

        if ($schedule->contract_id) {
            return $schedule->contract?->assets()->where('status', 'active')->get() ?? collect();
        }

        return Asset::query()
            ->where('organization_id', $schedule->organization_id)
            ->where('status', 'active')
            ->get();
    }

    private function resolveTechnicianForTicket(
        MaintenanceSchedule $schedule,
        ?int $override,
        bool $forceAuto
    ): ?int {
        if ($forceAuto) {
            return $this->assignment->pickLeastLoaded($schedule->organization_id);
        }

        if ($override) {
            return $this->assignment->resolve($schedule->organization_id, $override, false);
        }

        if ($schedule->default_technician_id) {
            return $this->assignment->resolve($schedule->organization_id, $schedule->default_technician_id, false);
        }

        return $this->assignment->pickLeastLoaded($schedule->organization_id);
    }
}
