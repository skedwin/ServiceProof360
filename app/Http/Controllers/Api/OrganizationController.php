<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\InstitutionApplicationReceived;
use App\Models\Organization;
use App\Models\User;
use App\Support\OrganizationCode;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;

class OrganizationController extends Controller
{
    /**
     * Public SaaS signup: application pending platform approval (no login yet).
     */
    public function register(Request $request): JsonResponse
    {
        $data = $request->validate([
            'organization_name' => ['required', 'string', 'max:255'],
            'organization_code' => ['nullable', 'string', 'max:50', 'regex:/^[A-Za-z0-9_-]+$/', 'unique:organizations,code'],
            'organization_type' => ['nullable', 'string', 'max:50'],
            'organization_email' => ['nullable', 'email', 'max:150'],
            'organization_phone' => ['nullable', 'string', 'max:50'],
            'city' => ['nullable', 'string', 'max:100'],
            'country' => ['nullable', 'string', 'max:100'],
            'planning_year_type' => ['nullable', 'in:fiscal,calendar'],
            'admin_name' => ['required', 'string', 'max:150'],
            'admin_email' => ['required', 'email', 'max:150', 'unique:users,email'],
            'admin_phone' => ['nullable', 'string', 'max:50'],
            'password' => ['required', 'confirmed', 'min:8'],
        ]);

        $code = $data['organization_code']
            ?? OrganizationCode::uniqueFromName($data['organization_name']);

        if (Organization::query()->where('code', $code)->exists()) {
            throw ValidationException::withMessages([
                'organization_code' => ['This institution code is already taken.'],
            ]);
        }

        $result = DB::transaction(function () use ($data, $code) {
            $organization = Organization::create([
                'name' => $data['organization_name'],
                'code' => strtoupper($code),
                'type' => $data['organization_type'] ?? 'corporate',
                'email' => $data['organization_email'] ?? $data['admin_email'],
                'billing_email' => $data['organization_email'] ?? $data['admin_email'],
                'phone' => $data['organization_phone'] ?? $data['admin_phone'] ?? null,
                'city' => $data['city'] ?? null,
                'country' => $data['country'] ?? 'Kenya',
                'planning_year_type' => $data['planning_year_type'] ?? 'fiscal',
                'plan' => 'starter',
                'subscription_status' => 'none',
                'trial_ends_at' => null,
                'is_active' => false,
                'onboarding_status' => 'pending_approval',
            ]);

            $user = User::create([
                'organization_id' => $organization->id,
                'name' => $data['admin_name'],
                'email' => $data['admin_email'],
                'phone' => $data['admin_phone'] ?? null,
                'password' => Hash::make($data['password']),
                'is_active' => false,
            ]);

            $user->assignRole('Super Administrator');

            return compact('organization', 'user');
        });

        Mail::to($result['user']->email)->send(
            new InstitutionApplicationReceived($result['organization'], $result['user'])
        );

        return response()->json([
            'message' => 'Application submitted. Check your email — a platform administrator must approve before you can sign in.',
            'status' => 'pending_approval',
            'organization' => [
                'id' => $result['organization']->id,
                'name' => $result['organization']->name,
                'code' => $result['organization']->code,
            ],
            'email' => $result['user']->email,
        ], 201);
    }
}
