<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Organization;
use App\Support\Tenant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Laravel\Cashier\Exceptions\IncompletePayment;

class BillingController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $org = $this->organization();

        $subscription = $org->subscription('default');

        return response()->json([
            'billing' => [
                'plan' => $org->plan,
                'subscription_status' => $org->subscription_status,
                'trial_ends_at' => $org->trial_ends_at?->toIso8601String(),
                'billing_email' => $org->billing_email ?: $org->email,
                'pm_type' => $org->pm_type,
                'pm_last_four' => $org->pm_last_four,
                'stripe_id' => $org->stripe_id,
                'has_billing_access' => $org->hasBillingAccess(),
                'is_locked' => $org->isLocked(),
                'locked_reason' => $org->locked_reason,
                'subscription' => $subscription ? [
                    'stripe_status' => $subscription->stripe_status,
                    'stripe_price' => $subscription->stripe_price,
                    'ends_at' => $subscription->ends_at?->toIso8601String(),
                    'on_trial' => $subscription->onTrial(),
                    'canceled' => $subscription->canceled(),
                ] : null,
            ],
            'plans' => collect(config('billing.plans'))->map(fn ($plan, $key) => [
                'key' => $key,
                'name' => $plan['name'],
                'amount_display' => $plan['amount_display'],
                'price_id' => $plan['price_id'],
                'limits' => $plan['limits'],
                'checkout_ready' => filled($plan['price_id']) && filled(config('cashier.secret')),
            ])->values(),
        ]);
    }

    public function plans(): JsonResponse
    {
        return response()->json([
            'plans' => collect(config('billing.plans'))->map(fn ($plan, $key) => [
                'key' => $key,
                'name' => $plan['name'],
                'amount_display' => $plan['amount_display'],
                'limits' => $plan['limits'],
                'checkout_ready' => filled($plan['price_id']) && filled(config('cashier.secret')),
            ])->values(),
        ]);
    }

    public function checkout(Request $request): JsonResponse
    {
        $org = $this->organization();

        if ($org->isLocked() && $org->locked_reason !== 'billing') {
            throw ValidationException::withMessages([
                'billing' => ['This institution is locked by the platform. Contact support.'],
            ]);
        }

        $data = $request->validate([
            'plan' => ['required', Rule::in(Organization::PLANS)],
        ]);

        $plan = config('billing.plans.'.$data['plan']);
        $priceId = $plan['price_id'] ?? null;

        if (! $priceId || ! config('cashier.secret')) {
            throw ValidationException::withMessages([
                'plan' => ['Stripe is not configured for this plan yet. Contact the platform administrator.'],
            ]);
        }

        $org->createOrGetStripeCustomer([
            'email' => $org->stripeEmail(),
            'name' => $org->name,
            'metadata' => [
                'organization_id' => $org->id,
                'organization_code' => $org->code,
            ],
        ]);

        $org->update([
            'plan' => $data['plan'],
            'billing_email' => $org->billing_email ?: $org->email,
        ]);

        $success = url('/app/settings?billing=success');
        $cancel = url('/app/settings?billing=cancel');

        try {
            $checkout = $org->newSubscription('default', $priceId)
                ->allowPromotionCodes()
                ->checkout([
                    'success_url' => $success.'&session_id={CHECKOUT_SESSION_ID}',
                    'cancel_url' => $cancel,
                    'customer_update' => ['address' => 'auto'],
                ]);

            return response()->json([
                'url' => $checkout->url,
            ]);
        } catch (IncompletePayment $e) {
            throw ValidationException::withMessages([
                'billing' => ['Payment could not be completed: '.$e->getMessage()],
            ]);
        }
    }

    public function portal(Request $request): JsonResponse
    {
        $org = $this->organization();

        if (! $org->hasStripeId()) {
            throw ValidationException::withMessages([
                'billing' => ['No Stripe customer yet. Start a subscription first.'],
            ]);
        }

        return response()->json([
            'url' => $org->billingPortalUrl(url('/app/settings')),
        ]);
    }

    private function organization(): Organization
    {
        $orgId = Tenant::id();
        abort_unless($orgId, 403, 'Institution context required.');

        return Organization::query()->findOrFail($orgId);
    }
}
