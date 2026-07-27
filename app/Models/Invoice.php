<?php

namespace App\Models;

use App\Models\Concerns\BelongsToOrganization;
use App\Models\Concerns\ScopesToVendor;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Invoice extends Model
{
    use BelongsToOrganization, ScopesToVendor, SoftDeletes;

    public const STATUSES = [
        'draft',
        'submitted',
        'under_validation',
        'validated',
        'payment_approved',
        'disputed',
    ];

    protected $fillable = [
        'organization_id',
        'vendor_id',
        'contract_id',
        'submitted_by',
        'validated_by',
        'invoice_number',
        'invoice_date',
        'due_date',
        'amount',
        'currency',
        'status',
        'validation_checks',
        'validation_notes',
        'dispute_reason',
        'submitted_at',
        'validated_at',
    ];

    protected function casts(): array
    {
        return [
            'invoice_date' => 'date:Y-m-d',
            'due_date' => 'date:Y-m-d',
            'amount' => 'decimal:2',
            'validation_checks' => 'array',
            'submitted_at' => 'datetime',
            'validated_at' => 'datetime',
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

    public function contract(): BelongsTo
    {
        return $this->belongsTo(Contract::class);
    }

    public function submitter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'submitted_by');
    }

    public function validator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'validated_by');
    }

    public function lines(): HasMany
    {
        return $this->hasMany(InvoiceLine::class);
    }

    public static function nextNumber(int $organizationId): string
    {
        $count = static::withTrashed()->where('organization_id', $organizationId)->count() + 1;

        return 'INV-'.now()->format('Y').'-'.str_pad((string) $count, 4, '0', STR_PAD_LEFT);
    }

    /**
     * Resolve a contract id from linked job cards when invoice.contract_id is empty.
     */
    public function resolveContractIdFromLines(): ?int
    {
        $this->loadMissing('lines.jobCard:id,contract_id');

        $ranked = $this->lines
            ->map(fn (InvoiceLine $line) => $line->jobCard?->contract_id)
            ->filter()
            ->countBy()
            ->sortDesc();

        $id = $ranked->keys()->first();

        return $id ? (int) $id : null;
    }

    public function syncContractFromLines(bool $persist = true): ?int
    {
        if ($this->contract_id) {
            return (int) $this->contract_id;
        }

        $contractId = $this->resolveContractIdFromLines();
        if ($contractId && $persist) {
            $this->forceFill(['contract_id' => $contractId])->save();
            $this->load('contract');
        }

        return $contractId;
    }
}
