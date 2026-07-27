<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Organization;
use App\Services\AuditLogger;
use App\Support\Tenant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
            'remember' => ['sometimes', 'boolean'],
        ]);

        if (! Auth::attempt([
            'email' => $credentials['email'],
            'password' => $credentials['password'],
        ], $request->boolean('remember'))) {
            throw ValidationException::withMessages([
                'email' => ['These credentials do not match our records.'],
            ]);
        }

        $request->session()->regenerate();

        $user = Auth::user();

        if (! $user->is_active) {
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            throw ValidationException::withMessages([
                'email' => ['This account is inactive.'],
            ]);
        }

        $org = $user->organization;
        if ($org && $org->onboarding_status === 'pending_approval') {
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            throw ValidationException::withMessages([
                'email' => ['Your institution application is awaiting platform approval. Check your email for updates.'],
            ]);
        }

        if ($org && $org->onboarding_status === 'rejected') {
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            throw ValidationException::withMessages([
                'email' => ['Your institution application was not approved. Contact support for help.'],
            ]);
        }

        if ($org && ! $org->is_active) {
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            throw ValidationException::withMessages([
                'email' => ['This institution is inactive.'],
            ]);
        }

        app(AuditLogger::class)->log('auth.login', $user, null, [
            'email' => $user->email,
        ], $request);

        return response()->json([
            'user' => self::transformUser($user),
        ]);
    }

    public function user(Request $request): JsonResponse
    {
        return response()->json([
            'user' => self::transformUser($request->user()),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $user = $request->user();
        if ($user) {
            app(AuditLogger::class)->log('auth.logout', $user, null, [
                'email' => $user->email,
            ], $request);
        }

        Tenant::exitInstitution();
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->json(['message' => 'Logged out']);
    }

    public static function transformUser($user): array
    {
        $user->loadMissing(['organization:id,name,code,logo_path,plan,subscription_status,trial_ends_at,locked_at,locked_reason']);

        $org = $user->organization;
        $isPlatformAdmin = $user->hasRole('Super Administrator') && ! $user->organization_id;
        $actingOrg = null;
        if ($isPlatformAdmin && Tenant::isActingAsInstitution()) {
            $actingOrg = Tenant::actingOrganization();
        }

        $organizationPayload = self::organizationPayload($actingOrg ?: $org);

        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'phone' => $user->phone,
            'organization_id' => $actingOrg?->id ?? $user->organization_id,
            'vendor_id' => $user->vendor_id,
            'is_vendor_user' => (bool) $user->vendor_id,
            'is_platform_admin' => $isPlatformAdmin,
            'is_impersonating' => (bool) $actingOrg,
            'roles' => $user->getRoleNames()->values()->all(),
            'permissions' => $user->getAllPermissions()->pluck('name')->values()->all(),
            'organization' => $organizationPayload,
            'acting_organization' => $actingOrg ? self::organizationPayload($actingOrg) : null,
        ];
    }

    private static function organizationPayload(?Organization $org): ?array
    {
        if (! $org) {
            return null;
        }

        return [
            'id' => $org->id,
            'name' => $org->name,
            'code' => $org->code,
            'logo_url' => $org->logo_path
                ? asset('storage/'.$org->logo_path)
                : null,
            'plan' => $org->plan,
            'subscription_status' => $org->subscription_status,
            'trial_ends_at' => $org->trial_ends_at?->toIso8601String(),
            'is_locked' => (bool) $org->locked_at,
            'locked_reason' => $org->locked_reason,
            'has_billing_access' => $org->hasBillingAccess(),
        ];
    }
}
