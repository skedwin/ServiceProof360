<?php

namespace App\Services;

use App\Models\Organization;
use Carbon\Carbon;

class OrganizationSubscriptionSync
{
    public function fromStripeSubscription(Organization $org, array $subscription): void
    {
        $status = $subscription['status'] ?? 'none';
        $priceId = $subscription['items']['data'][0]['price']['id']
            ?? $subscription['plan']['id']
            ?? null;

        $planKey = $this->planKeyFromPriceId($priceId) ?? $org->plan;

        $org->forceFill([
            'subscription_status' => $this->mapStatus($status),
            'plan' => $planKey,
            'trial_ends_at' => isset($subscription['trial_end']) && $subscription['trial_end']
                ? Carbon::createFromTimestamp($subscription['trial_end'])
                : $org->trial_ends_at,
        ])->save();

        if (in_array($status, ['active', 'trialing'], true) && $org->locked_reason === 'billing') {
            $org->forceFill([
                'locked_at' => null,
                'locked_reason' => null,
                'locked_by' => null,
            ])->save();
        }

        if (in_array($status, ['unpaid', 'canceled'], true)) {
            $this->lockForBilling($org, 'Subscription '.$status);
        }
    }

    public function markPastDue(Organization $org): void
    {
        $org->forceFill(['subscription_status' => 'past_due'])->save();

        $grace = (int) config('billing.grace_days', 3);
        // Lock immediately if already past grace from trial end; otherwise leave past_due.
        if ($org->trial_ends_at && $org->trial_ends_at->lt(now()->subDays($grace))) {
            $this->lockForBilling($org, 'Payment failed');
        }
    }

    public function markActiveFromInvoice(Organization $org, array $invoice): void
    {
        if (($invoice['paid'] ?? false) !== true) {
            return;
        }

        $org->forceFill(['subscription_status' => 'active'])->save();

        if ($org->locked_reason === 'billing') {
            $org->forceFill([
                'locked_at' => null,
                'locked_reason' => null,
                'locked_by' => null,
            ])->save();
        }
    }

    public function fromStripeCustomer(Organization $org, array $customer): void
    {
        $org->forceFill([
            'billing_email' => $customer['email'] ?? $org->billing_email,
            'pm_type' => $customer['invoice_settings']['default_payment_method'] ?? $org->pm_type,
        ])->save();
    }

    public function lockForBilling(Organization $org, string $reason): void
    {
        if ($org->isLocked() && $org->locked_reason !== 'billing') {
            return;
        }

        $org->forceFill([
            'locked_at' => $org->locked_at ?? now(),
            'locked_reason' => 'billing',
        ])->save();
    }

    private function mapStatus(string $stripeStatus): string
    {
        return match ($stripeStatus) {
            'trialing' => 'trialing',
            'active' => 'active',
            'past_due' => 'past_due',
            'canceled' => 'canceled',
            'unpaid' => 'unpaid',
            'incomplete', 'incomplete_expired' => 'unpaid',
            default => 'none',
        };
    }

    private function planKeyFromPriceId(?string $priceId): ?string
    {
        if (! $priceId) {
            return null;
        }

        foreach (config('billing.plans', []) as $key => $plan) {
            if (($plan['price_id'] ?? null) === $priceId) {
                return $key;
            }
        }

        return null;
    }
}
