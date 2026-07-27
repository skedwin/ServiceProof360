<?php

namespace App\Http\Controllers\Api\Platform;

use App\Http\Controllers\Controller;
use App\Models\Organization;
use App\Models\OrganizationInvitation;
use Illuminate\Http\JsonResponse;

class DashboardController extends Controller
{
    public function __invoke(): JsonResponse
    {
        $pending = Organization::query()
            ->where('onboarding_status', 'pending_approval')
            ->withCount('users')
            ->latest()
            ->limit(8)
            ->get()
            ->map(fn (Organization $o) => $o->toPlatformArray());

        $locked = Organization::query()
            ->whereNotNull('locked_at')
            ->latest('locked_at')
            ->limit(8)
            ->get()
            ->map(fn (Organization $o) => $o->toPlatformArray());

        $pastDue = Organization::query()
            ->where('onboarding_status', 'approved')
            ->whereIn('subscription_status', ['past_due', 'unpaid', 'canceled'])
            ->latest()
            ->limit(8)
            ->get()
            ->map(fn (Organization $o) => $o->toPlatformArray());

        $trialsEnding = Organization::query()
            ->where('onboarding_status', 'approved')
            ->where('subscription_status', 'trialing')
            ->whereNotNull('trial_ends_at')
            ->whereBetween('trial_ends_at', [now(), now()->addDays(7)])
            ->orderBy('trial_ends_at')
            ->limit(8)
            ->get()
            ->map(fn (Organization $o) => $o->toPlatformArray());

        $openInvites = OrganizationInvitation::query()
            ->where('status', 'pending')
            ->where('expires_at', '>', now())
            ->count();

        return response()->json([
            'stats' => [
                'institutions_total' => Organization::query()->count(),
                'pending_approval' => Organization::query()->where('onboarding_status', 'pending_approval')->count(),
                'approved' => Organization::query()->where('onboarding_status', 'approved')->count(),
                'locked' => Organization::query()->whereNotNull('locked_at')->count(),
                'past_due' => Organization::query()->whereIn('subscription_status', ['past_due', 'unpaid'])->count(),
                'open_invites' => $openInvites,
            ],
            'pending_applications' => $pending,
            'locked_institutions' => $locked,
            'billing_attention' => $pastDue,
            'trials_ending_soon' => $trialsEnding,
        ]);
    }
}
