<?php

namespace App\Http\Middleware;

use App\Support\Tenant;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureOrganizationTenant
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        if (! $user) {
            return $next($request);
        }

        // Platform super admins may operate without an org (future cross-tenant tools).
        if ($user->hasRole('Super Administrator') && ! $user->organization_id) {
            return $next($request);
        }

        if (! $user->organization_id) {
            return response()->json([
                'message' => 'Your account is not linked to an institution. Contact your administrator.',
            ], 403);
        }

        return $next($request);
    }
}
