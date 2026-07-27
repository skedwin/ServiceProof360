<?php

namespace App\Models;

use App\Models\Concerns\BelongsToOrganization;
use App\Models\Concerns\ScopesToVendor;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class JobCard extends Model
{
    use BelongsToOrganization, ScopesToVendor, SoftDeletes;

    public const STATUSES = [
        'assigned',
        'on_site',
        'verified',
        'in_progress',
        'evidence_complete',
        'awaiting_user',
        'awaiting_ict',
        'closed',
        'rejected',
        'blocked',
        'cancelled',
    ];

    protected $fillable = [
        'organization_id',
        'service_ticket_id',
        'asset_id',
        'contract_id',
        'technician_id',
        'job_number',
        'status',
        'verification_status',
        'verification_color',
        'verification_checks',
        'started_at',
        'completed_at',
        'service_date',
        'work_performed',
        'findings',
        'recommendations',
        'parts_replaced',
        'rejection_reason',
    ];

    protected function casts(): array
    {
        return [
            'verification_checks' => 'array',
            'started_at' => 'datetime',
            'completed_at' => 'datetime',
            'service_date' => 'date:Y-m-d',
        ];
    }

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    public function ticket(): BelongsTo
    {
        return $this->belongsTo(ServiceTicket::class, 'service_ticket_id');
    }

    public function asset(): BelongsTo
    {
        return $this->belongsTo(Asset::class);
    }

    public function contract(): BelongsTo
    {
        return $this->belongsTo(Contract::class);
    }

    public function technician(): BelongsTo
    {
        return $this->belongsTo(User::class, 'technician_id');
    }

    public function evidences(): HasMany
    {
        return $this->hasMany(ServiceEvidence::class);
    }

    public function approvals(): HasMany
    {
        return $this->hasMany(ServiceApproval::class);
    }

    public function invoiceLines(): HasMany
    {
        return $this->hasMany(InvoiceLine::class);
    }

    public function userApproval(): ?ServiceApproval
    {
        return $this->approvals->firstWhere('role', 'end_user');
    }

    public function ictApproval(): ?ServiceApproval
    {
        return $this->approvals->firstWhere('role', 'ict_officer');
    }
}
