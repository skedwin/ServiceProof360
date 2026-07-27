<?php

namespace App\Http\Controllers\Api\Platform;

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Controller;
use App\Models\Organization;
use App\Services\AuditLogger;
use App\Support\Tenant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class ImpersonationController extends Controller
{
    public function enter(Request $request, Organization $organization): JsonResponse
    {
        if (! $organization->is_active) {
            throw ValidationException::withMessages([
                'institution' => ['This institution is inactive.'],
            ]);
        }

        if ($organization->onboarding_status === 'rejected') {
            throw ValidationException::withMessages([
                'institution' => ['This institution application was rejected.'],
            ]);
        }

        Tenant::enterInstitution((int) $organization->id);

        app(AuditLogger::class)->log('platform.institution.entered', $organization, null, [
            'name' => $organization->name,
            'code' => $organization->code,
        ], $request);

        return response()->json([
            'message' => 'Now viewing as '.$organization->name.'.',
            'user' => AuthController::transformUser($request->user()),
        ]);
    }

    public function exit(Request $request): JsonResponse
    {
        $acting = Tenant::actingOrganization();
        Tenant::exitInstitution();

        if ($acting) {
            app(AuditLogger::class)->log('platform.institution.exited', $acting, null, [
                'name' => $acting->name,
                'code' => $acting->code,
            ], $request);
        }

        return response()->json([
            'message' => 'Returned to platform admin view.',
            'user' => AuthController::transformUser($request->user()),
        ]);
    }
}
