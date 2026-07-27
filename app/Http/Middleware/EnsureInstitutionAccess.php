<?php

namespace App\Http\Middleware;

use App\Models\Organization;
use App\Support\Tenant;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureInstitutionAccess
{
    public function handle(Request $request, Closure $next): Response
    {
        if (Tenant::isPlatformAdmin()) {
            return $next($request);
        }

        $orgId = Tenant::id();
        if (! $orgId) {
            return $next($request);
        }

        $path = trim($request->path(), '/');
        // Allow session bootstrap and billing recovery while locked/unpaid.
        $allowed = [
            'api/user',
            'api/logout',
            'api/billing',
            'api/billing/checkout',
            'api/billing/portal',
            'api/billing/plans',
        ];

        foreach ($allowed as $prefix) {
            if ($path === $prefix || str_starts_with($path, $prefix.'/')) {
                return $next($request);
            }
        }

        $org = Organization::query()->find($orgId);
        if (! $org) {
            return response()->json(['message' => 'Institution not found.'], 403);
        }

        if ($org->isLocked()) {
            return response()->json([
                'message' => 'This institution is locked.',
                'code' => 'institution_locked',
                'reason' => $org->locked_reason,
                'locked_at' => $org->locked_at?->toIso8601String(),
            ], 403);
        }

        if ($org->isPendingApproval()) {
            return response()->json([
                'message' => 'Institution application is awaiting platform approval.',
                'code' => 'pending_approval',
            ], 403);
        }

        if (! $org->isApproved() || ! $org->is_active) {
            return response()->json([
                'message' => 'This institution is not active.',
                'code' => 'institution_inactive',
            ], 403);
        }

        if (! $org->hasBillingAccess()) {
            return response()->json([
                'message' => 'Subscription required to continue. Please update billing.',
                'code' => 'subscription_required',
                'subscription_status' => $org->subscription_status,
                'plan' => $org->plan,
            ], 403);
        }

        return $next($request);
    }
}
