<?php

namespace App\Support;

use App\Models\Organization;
use App\Models\User;
use Illuminate\Support\Facades\Auth;

class Tenant
{
    public const ACTING_ORGANIZATION_SESSION_KEY = 'acting_organization_id';

    public static function user(): ?User
    {
        $user = Auth::user();

        return $user instanceof User ? $user : null;
    }

    public static function id(): ?int
    {
        if (self::isActingAsInstitution()) {
            return self::actingOrganizationId();
        }

        return self::user()?->organization_id;
    }

    public static function vendorId(): ?int
    {
        return self::user()?->vendor_id;
    }

    public static function isPlatformAdmin(): bool
    {
        $user = self::user();

        return $user?->hasRole('Super Administrator') === true && ! $user->organization_id;
    }

    public static function isVendorUser(): bool
    {
        return self::vendorId() !== null;
    }

    public static function actingOrganizationId(): ?int
    {
        if (! self::isPlatformAdmin()) {
            return null;
        }

        $id = session(self::ACTING_ORGANIZATION_SESSION_KEY);

        return $id ? (int) $id : null;
    }

    public static function isActingAsInstitution(): bool
    {
        return self::actingOrganizationId() !== null;
    }

    public static function enterInstitution(int $organizationId): void
    {
        session([self::ACTING_ORGANIZATION_SESSION_KEY => $organizationId]);
    }

    public static function exitInstitution(): void
    {
        session()->forget(self::ACTING_ORGANIZATION_SESSION_KEY);
    }

    public static function actingOrganization(): ?Organization
    {
        $id = self::actingOrganizationId();
        if (! $id) {
            return null;
        }

        return Organization::query()->find($id);
    }
}
