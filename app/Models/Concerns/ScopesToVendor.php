<?php

namespace App\Models\Concerns;

use App\Support\Tenant;
use Illuminate\Database\Eloquent\Builder;

trait ScopesToVendor
{
    /**
     * Limit results to the authenticated vendor user's workload / contracts.
     */
    public function scopeForVendorUser(Builder $query): Builder
    {
        $vendorId = Tenant::vendorId();
        if (! $vendorId) {
            return $query;
        }

        $table = $query->getModel()->getTable();

        if ($table === 'job_cards') {
            return $query->where(function (Builder $q) use ($vendorId) {
                $q->where('technician_id', Tenant::user()?->id)
                    ->orWhereHas('contract', fn (Builder $c) => $c->where('vendor_id', $vendorId));
            });
        }

        if ($table === 'service_tickets') {
            return $query->where(function (Builder $q) use ($vendorId) {
                $q->where('assigned_to', Tenant::user()?->id)
                    ->orWhereHas('contract', fn (Builder $c) => $c->where('vendor_id', $vendorId))
                    ->orWhereHas('jobCard.contract', fn (Builder $c) => $c->where('vendor_id', $vendorId));
            });
        }

        if ($table === 'invoices') {
            return $query->where('vendor_id', $vendorId);
        }

        if ($table === 'contracts') {
            return $query->where('vendor_id', $vendorId);
        }

        return $query;
    }

    /**
     * Abort 404 when a vendor user tries to open another vendor's record.
     */
    public function assertAccessibleToCurrentUser(): void
    {
        if (! Tenant::isVendorUser()) {
            return;
        }

        $visible = static::query()
            ->forVendorUser()
            ->whereKey($this->getKey())
            ->exists();

        abort_unless($visible, 404);
    }
}
