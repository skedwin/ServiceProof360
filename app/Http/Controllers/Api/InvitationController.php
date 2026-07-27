<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\InstitutionInvitationMail;
use App\Models\Organization;
use App\Models\OrganizationInvitation;
use App\Models\User;
use App\Models\Vendor;
use App\Support\Tenant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Spatie\Permission\Models\Role;

class InvitationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $invites = OrganizationInvitation::query()
            ->with(['inviter:id,name', 'vendor:id,name'])
            ->where('organization_id', Tenant::id())
            ->latest()
            ->paginate((int) $request->integer('per_page', 20));

        $invites->getCollection()->transform(function (OrganizationInvitation $invite) {
            return [
                ...$invite->toArray(),
                'accept_url' => $invite->status === 'pending' ? $invite->acceptUrl() : null,
                'is_expired' => $invite->status === 'pending' && $invite->expires_at->isPast(),
            ];
        });

        return response()->json($invites);
    }

    public function store(Request $request): JsonResponse
    {
        $orgId = Tenant::id();
        abort_unless($orgId, 403, 'Institution context required.');

        $data = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'email' => ['required', 'email', 'max:150'],
            'role' => ['required', 'string', Rule::exists('roles', 'name')],
            'vendor_id' => [
                'nullable',
                Rule::exists('vendors', 'id')->where(fn ($q) => $q->where('organization_id', $orgId)),
            ],
            'expires_in_days' => ['nullable', 'integer', 'min:1', 'max:30'],
        ]);

        if (User::query()->where('email', $data['email'])->exists()) {
            throw ValidationException::withMessages([
                'email' => ['A user with this email already exists.'],
            ]);
        }

        if (strtolower($data['role']) === 'super administrator' && ! $request->user()->hasRole('Super Administrator')) {
            throw ValidationException::withMessages([
                'role' => ['Only a Super Administrator can invite another Super Administrator.'],
            ]);
        }

        OrganizationInvitation::query()
            ->where('organization_id', $orgId)
            ->where('email', $data['email'])
            ->where('status', 'pending')
            ->update(['status' => 'revoked']);

        $invite = OrganizationInvitation::create([
            'organization_id' => $orgId,
            'invited_by' => $request->user()->id,
            'vendor_id' => $data['vendor_id'] ?? null,
            'name' => $data['name'],
            'email' => $data['email'],
            'role' => $data['role'],
            'token' => OrganizationInvitation::generateToken(),
            'status' => 'pending',
            'expires_at' => now()->addDays((int) ($data['expires_in_days'] ?? 7)),
        ]);

        $organization = Organization::query()->findOrFail($orgId);
        Mail::to($invite->email)->send(new InstitutionInvitationMail($invite, $organization));

        return response()->json([
            'message' => 'Invitation created and email sent.',
            'invitation' => [
                ...$invite->fresh(['inviter:id,name', 'vendor:id,name'])->toArray(),
                'accept_url' => $invite->acceptUrl(),
            ],
        ], 201);
    }

    public function show(string $token): JsonResponse
    {
        $invite = OrganizationInvitation::query()
            ->with('organization')
            ->where('token', $token)
            ->firstOrFail();

        if (! $invite->isPending()) {
            return response()->json([
                'message' => $invite->status === 'accepted'
                    ? 'This invitation has already been accepted.'
                    : 'This invitation is no longer valid.',
                'valid' => false,
            ], 410);
        }

        return response()->json([
            'valid' => true,
            'invitation' => $invite->toPublicArray(),
        ]);
    }

    public function accept(Request $request, string $token): JsonResponse
    {
        $invite = OrganizationInvitation::query()
            ->with('organization')
            ->where('token', $token)
            ->firstOrFail();

        if (! $invite->isPending()) {
            throw ValidationException::withMessages([
                'token' => ['This invitation is no longer valid.'],
            ]);
        }

        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:150'],
            'password' => ['required', 'confirmed', 'min:8'],
            'phone' => ['nullable', 'string', 'max:50'],
        ]);

        if (User::query()->where('email', $invite->email)->exists()) {
            throw ValidationException::withMessages([
                'email' => ['A user with this email already exists. Sign in instead.'],
            ]);
        }

        if (! Role::query()->where('name', $invite->role)->exists()) {
            throw ValidationException::withMessages([
                'role' => ['The invited role no longer exists.'],
            ]);
        }

        if ($invite->vendor_id) {
            $vendorOk = Vendor::withoutGlobalScopes()
                ->whereKey($invite->vendor_id)
                ->where('organization_id', $invite->organization_id)
                ->exists();
            if (! $vendorOk) {
                throw ValidationException::withMessages([
                    'vendor_id' => ['The invited vendor is invalid.'],
                ]);
            }
        }

        $user = DB::transaction(function () use ($invite, $data) {
            $user = User::create([
                'organization_id' => $invite->organization_id,
                'vendor_id' => $invite->vendor_id,
                'name' => $data['name'] ?? $invite->name,
                'email' => $invite->email,
                'phone' => $data['phone'] ?? null,
                'password' => Hash::make($data['password']),
                'is_active' => true,
            ]);

            $user->assignRole($invite->role);

            $invite->update([
                'status' => 'accepted',
                'accepted_at' => now(),
            ]);

            return $user;
        });

        Auth::guard('web')->login($user);

        if ($request->hasSession()) {
            $request->session()->regenerate();
        }

        return response()->json([
            'message' => 'Welcome! Your account is ready.',
            'user' => AuthController::transformUser($user->fresh()),
        ]);
    }

    public function revoke(Request $request, OrganizationInvitation $invitation): JsonResponse
    {
        abort_unless($invitation->organization_id === Tenant::id(), 404);

        if ($invitation->status !== 'pending') {
            throw ValidationException::withMessages([
                'invitation' => ['Only pending invitations can be revoked.'],
            ]);
        }

        $invitation->update(['status' => 'revoked']);

        return response()->json(['message' => 'Invitation revoked.']);
    }
}
