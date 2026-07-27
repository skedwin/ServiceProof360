<?php

namespace App\Listeners;

use App\Models\Organization;
use App\Services\OrganizationSubscriptionSync;
use Laravel\Cashier\Events\WebhookReceived;

class SyncOrganizationFromStripeWebhook
{
    public function __construct(private OrganizationSubscriptionSync $sync)
    {
    }

    public function handle(WebhookReceived $event): void
    {
        $payload = $event->payload;
        $type = $payload['type'] ?? null;
        $object = $payload['data']['object'] ?? [];

        if (! $type) {
            return;
        }

        $customerId = $object['customer'] ?? null;
        if (! $customerId && ($object['object'] ?? null) === 'customer') {
            $customerId = $object['id'] ?? null;
        }

        if (! $customerId) {
            return;
        }

        $org = Organization::query()->where('stripe_id', $customerId)->first();
        if (! $org) {
            return;
        }

        match (true) {
            str_starts_with($type, 'customer.subscription.') => $this->sync->fromStripeSubscription($org, $object),
            $type === 'invoice.payment_failed' => $this->sync->markPastDue($org),
            $type === 'invoice.paid' => $this->sync->markActiveFromInvoice($org, $object),
            $type === 'customer.updated' => $this->sync->fromStripeCustomer($org, $object),
            default => null,
        };
    }
}
