<?php

namespace App\Models;

use App\Models\Concerns\BelongsToOrganization;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MaintenanceSchedule extends Model
{
    use BelongsToOrganization;
    protected $fillable = [
        'organization_id',
        'contract_id',
        'asset_id',
        'title',
        'frequency',
        'plan_frequency',
        'period_label',
        'interval_months',
        'start_date',
        'next_due_date',
        'last_generated_at',
        'status',
        'notes',
        'created_by',
        'default_technician_id',
    ];

    protected $appends = [
        'can_delete',
        'delete_blocked_reason',
    ];

    protected function casts(): array
    {
        return [
            'start_date' => 'date:Y-m-d',
            'next_due_date' => 'date:Y-m-d',
            'last_generated_at' => 'date:Y-m-d',
            'interval_months' => 'integer',
        ];
    }

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    public function contract(): BelongsTo
    {
        return $this->belongsTo(Contract::class);
    }

    public function asset(): BelongsTo
    {
        return $this->belongsTo(Asset::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function defaultTechnician(): BelongsTo
    {
        return $this->belongsTo(User::class, 'default_technician_id');
    }

    public function isPastDue(): bool
    {
        return $this->next_due_date !== null
            && $this->next_due_date->lt(now()->startOfDay());
    }

    /**
     * @param  bool  $deep  When true, also scan preventive tickets linked by title.
     */
    public function hasGeneratedData(bool $deep = true): bool
    {
        if ($this->last_generated_at) {
            return true;
        }

        if (! $deep) {
            return false;
        }

        return ServiceTicket::query()
            ->where('organization_id', $this->organization_id)
            ->where('type', 'preventive')
            ->where(function ($q) {
                $q->where('title', 'like', 'PM: '.$this->title.'%')
                    ->orWhere('title', 'like', '%'.$this->title.'%');
            })
            ->exists();
    }

    /**
     * @return list<string>
     */
    public function deletionBlockers(bool $deep = true): array
    {
        $reasons = [];

        if ($this->isPastDue()) {
            $reasons[] = 'Past schedules cannot be deleted.';
        }

        if ($this->hasGeneratedData($deep)) {
            $reasons[] = 'This schedule has generated tickets or job cards and cannot be deleted. Pause it instead.';
        }

        return $reasons;
    }

    public function canBeDeleted(bool $deep = true): bool
    {
        return $this->deletionBlockers($deep) === [];
    }

    protected function canDelete(): Attribute
    {
        // List views use the cheap check (last_generated_at + past due).
        return Attribute::get(fn () => $this->canBeDeleted(false));
    }

    protected function deleteBlockedReason(): Attribute
    {
        return Attribute::get(fn () => $this->deletionBlockers(false)[0] ?? null);
    }
}
