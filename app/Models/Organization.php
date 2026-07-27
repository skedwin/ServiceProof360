<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Laravel\Cashier\Billable;

class Organization extends Model
{
    use Billable;

    public const PLANS = ['starter', 'pro', 'enterprise'];

    public const ONBOARDING_STATUSES = [
        'pending_approval',
        'approved',
        'rejected',
    ];

    public const SUBSCRIPTION_STATUSES = [
        'none',
        'trialing',
        'active',
        'past_due',
        'canceled',
        'unpaid',
    ];

    protected $fillable = [
        'name',
        'code',
        'type',
        'email',
        'billing_email',
        'phone',
        'address',
        'city',
        'country',
        'logo_path',
        'planning_year_type',
        'plan',
        'subscription_status',
        'trial_ends_at',
        'is_active',
        'onboarding_status',
        'approved_at',
        'approved_by',
        'rejection_reason',
        'locked_at',
        'locked_reason',
        'locked_by',
        'stripe_id',
        'pm_type',
        'pm_last_four',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'trial_ends_at' => 'datetime',
            'approved_at' => 'datetime',
            'locked_at' => 'datetime',
        ];
    }

    public function users(): HasMany
    {
        return $this->hasMany(User::class);
    }

    public function assets(): HasMany
    {
        return $this->hasMany(Asset::class);
    }

    public function contracts(): HasMany
    {
        return $this->hasMany(Contract::class);
    }

    public function departments(): HasMany
    {
        return $this->hasMany(Department::class);
    }

    public function locations(): HasMany
    {
        return $this->hasMany(Location::class);
    }

    public function vendors(): HasMany
    {
        return $this->hasMany(Vendor::class);
    }

    public function invitations(): HasMany
    {
        return $this->hasMany(OrganizationInvitation::class);
    }

    public function lockedByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'locked_by');
    }

    public function isPendingApproval(): bool
    {
        return $this->onboarding_status === 'pending_approval';
    }

    public function isApproved(): bool
    {
        return $this->onboarding_status === 'approved';
    }

    public function isLocked(): bool
    {
        return $this->locked_at !== null;
    }

    public function hasBillingAccess(): bool
    {
        if (! $this->isApproved() || ! $this->is_active) {
            return false;
        }

        if ($this->isLocked()) {
            return false;
        }

        $status = $this->subscription_status ?: 'none';

        if (in_array($status, config('billing.active_statuses', ['trialing', 'active']), true)) {
            return true;
        }

        if ($this->trial_ends_at && $this->trial_ends_at->isFuture()) {
            return true;
        }

        return false;
    }

    public function stripeEmail(): ?string
    {
        return $this->billing_email ?: $this->email;
    }

    public function toPlatformArray(): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'code' => $this->code,
            'type' => $this->type,
            'email' => $this->email,
            'billing_email' => $this->billing_email,
            'phone' => $this->phone,
            'city' => $this->city,
            'country' => $this->country,
            'plan' => $this->plan,
            'subscription_status' => $this->subscription_status,
            'trial_ends_at' => $this->trial_ends_at?->toIso8601String(),
            'is_active' => $this->is_active,
            'onboarding_status' => $this->onboarding_status,
            'approved_at' => $this->approved_at?->toIso8601String(),
            'rejection_reason' => $this->rejection_reason,
            'is_locked' => $this->isLocked(),
            'locked_at' => $this->locked_at?->toIso8601String(),
            'locked_reason' => $this->locked_reason,
            'stripe_id' => $this->stripe_id,
            'pm_type' => $this->pm_type,
            'pm_last_four' => $this->pm_last_four,
            'logo_url' => $this->logo_path ? asset('storage/'.$this->logo_path) : null,
            'created_at' => $this->created_at?->toIso8601String(),
            'users_count' => $this->users_count ?? null,
            'assets_count' => $this->assets_count ?? null,
            'contracts_count' => $this->contracts_count ?? null,
        ];
    }
}
