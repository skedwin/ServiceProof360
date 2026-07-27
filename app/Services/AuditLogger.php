<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\Organization;
use App\Support\Tenant;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class AuditLogger
{
    public function log(
        string $action,
        ?Model $auditable = null,
        ?array $old = null,
        ?array $new = null,
        ?Request $request = null
    ): void {
        $request ??= request();
        $user = Auth::user();

        $organizationId = Tenant::id() ?: $user?->organization_id;
        if (! $organizationId && $auditable instanceof Organization) {
            $organizationId = $auditable->id;
        } elseif (! $organizationId && $auditable && isset($auditable->organization_id)) {
            $organizationId = $auditable->organization_id;
        }

        AuditLog::create([
            'organization_id' => $organizationId,
            'user_id' => $user?->id,
            'action' => $action,
            'auditable_type' => $auditable ? $auditable::class : null,
            'auditable_id' => $auditable?->getKey(),
            'old_values' => $old,
            'new_values' => $new,
            'ip_address' => $request?->ip(),
            'user_agent' => $request ? substr((string) $request->userAgent(), 0, 500) : null,
        ]);
    }
}
