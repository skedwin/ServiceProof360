<?php

namespace App\Models;

use App\Models\Concerns\BelongsToOrganization;
use App\Models\Concerns\ScopesToVendor;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Contract extends Model
{
    use BelongsToOrganization, ScopesToVendor, SoftDeletes;

    protected $fillable = [
        'organization_id',
        'vendor_id',
        'contract_number',
        'title',
        'contract_value',
        'currency',
        'start_date',
        'end_date',
        'sla_response_hours',
        'sla_resolution_hours',
        'status',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'start_date' => 'date:Y-m-d',
            'end_date' => 'date:Y-m-d',
            'contract_value' => 'decimal:2',
        ];
    }

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    public function vendor(): BelongsTo
    {
        return $this->belongsTo(Vendor::class);
    }

    public function assets(): BelongsToMany
    {
        return $this->belongsToMany(Asset::class, 'contract_assets')->withTimestamps();
    }

    public function isCurrentlyActive(): bool
    {
        return $this->status === 'active'
            && $this->start_date?->lte(now())
            && $this->end_date?->gte(now());
    }
}
