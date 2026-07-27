<?php

namespace App\Http\Controllers\Api\Platform;

use App\Http\Controllers\Controller;
use App\Mail\InstitutionApplicationApproved;
use App\Mail\InstitutionApplicationRejected;
use App\Mail\InstitutionInvitationMail;
use App\Models\Organization;
use App\Models\OrganizationInvitation;
use App\Models\User;
use App\Services\AuditLogger;
use App\Support\OrganizationCode;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class InstitutionController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $orgs = Organization::query()
            ->withCount(['users', 'assets', 'contracts'])
            ->when($request->filled('search'), function ($q) use ($request) {
                $term = '%'.$request->string('search').'%';
                $q->where(function ($inner) use ($term) {
                    $inner->where('name', 'like', $term)
                        ->orWhere('code', 'like', $term)
                        ->orWhere('email', 'like', $term);
                });
            })
            ->when($request->filled('status'), function ($q) use ($request) {
                $status = $request->string('status')->toString();
                if ($status === 'locked') {
                    $q->whereNotNull('locked_at');
                } elseif ($status === 'pending') {
                    $q->where('onboarding_status', 'pending_approval');
                } elseif ($status === 'active') {
                    $q->whereNull('locked_at')
                        ->where('onboarding_status', 'approved')
                        ->whereIn('subscription_status', config('billing.active_statuses'));
                }
            })
            ->latest()
            ->paginate((int) $request->integer('per_page', 20));

        $orgs->getCollection()->transform(fn (Organization $org) => $org->toPlatformArray());

        return response()->json($orgs);
    }

    public function show(Organization $organization): JsonResponse
    {
        $organization->loadCount(['users', 'assets', 'contracts', 'vendors']);

        return response()->json([
            'institution' => $organization->toPlatformArray(),
            'plans' => config('billing.plans'),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'code' => ['nullable', 'string', 'max:50', 'regex:/^[A-Za-z0-9_-]+$/', 'unique:organizations,code'],
            'type' => ['nullable', 'string', 'max:50'],
            'email' => ['nullable', 'email', 'max:150'],
            'billing_email' => ['nullable', 'email', 'max:150'],
            'phone' => ['nullable', 'string', 'max:50'],
            'city' => ['nullable', 'string', 'max:100'],
            'country' => ['nullable', 'string', 'max:100'],
            'plan' => ['nullable', Rule::in(Organization::PLANS)],
            'trial_days' => ['nullable', 'integer', 'min:0', 'max:90'],
            'admin_name' => ['required', 'string', 'max:150'],
            'admin_email' => ['required', 'email', 'max:150', 'unique:users,email'],
            'invite_admin' => ['sometimes', 'boolean'],
        ]);

        $code = $data['code'] ?? OrganizationCode::uniqueFromName($data['name']);
        $trialDays = (int) ($data['trial_days'] ?? config('billing.trial_days', 14));

        $result = DB::transaction(function () use ($data, $code, $trialDays, $request) {
            $organization = Organization::create([
                'name' => $data['name'],
                'code' => strtoupper($code),
                'type' => $data['type'] ?? 'corporate',
                'email' => $data['email'] ?? $data['admin_email'],
                'billing_email' => $data['billing_email'] ?? $data['email'] ?? $data['admin_email'],
                'phone' => $data['phone'] ?? null,
                'city' => $data['city'] ?? null,
                'country' => $data['country'] ?? 'Kenya',
                'plan' => $data['plan'] ?? 'starter',
                'subscription_status' => $trialDays > 0 ? 'trialing' : 'none',
                'trial_ends_at' => $trialDays > 0 ? now()->addDays($trialDays) : null,
                'is_active' => true,
                'onboarding_status' => 'approved',
                'approved_at' => now(),
                'approved_by' => $request->user()->id,
            ]);

            $invite = OrganizationInvitation::create([
                'organization_id' => $organization->id,
                'invited_by' => $request->user()->id,
                'name' => $data['admin_name'],
                'email' => $data['admin_email'],
                'role' => 'Super Administrator',
                'token' => OrganizationInvitation::generateToken(),
                'status' => 'pending',
                'expires_at' => now()->addDays(14),
            ]);

            return compact('organization', 'invite');
        });

        Mail::to($result['invite']->email)->send(
            new InstitutionInvitationMail($result['invite'], $result['organization'])
        );

        app(AuditLogger::class)->log('platform.institution.created', $result['organization'], null, [
            'code' => $result['organization']->code,
            'admin_email' => $result['invite']->email,
        ], $request);

        return response()->json([
            'message' => 'Institution created. Invitation email sent to the admin.',
            'institution' => $result['organization']->fresh()->loadCount(['users', 'assets', 'contracts'])->toPlatformArray(),
            'invitation' => [
                'email' => $result['invite']->email,
                'accept_url' => $result['invite']->acceptUrl(),
            ],
        ], 201);
    }

    public function update(Request $request, Organization $organization): JsonResponse
    {
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
            'type' => ['nullable', 'string', 'max:50'],
            'email' => ['nullable', 'email', 'max:150'],
            'billing_email' => ['nullable', 'email', 'max:150'],
            'phone' => ['nullable', 'string', 'max:50'],
            'city' => ['nullable', 'string', 'max:100'],
            'country' => ['nullable', 'string', 'max:100'],
            'is_active' => ['sometimes', 'boolean'],
            'plan' => ['nullable', Rule::in(Organization::PLANS)],
            'subscription_status' => ['sometimes', Rule::in(Organization::SUBSCRIPTION_STATUSES)],
            'trial_ends_at' => ['nullable', 'date'],
        ]);

        $organization->fill($data);
        $organization->save();

        return response()->json([
            'message' => 'Institution updated.',
            'institution' => $organization->fresh()->loadCount(['users', 'assets', 'contracts'])->toPlatformArray(),
        ]);
    }

    public function approve(Request $request, Organization $organization): JsonResponse
    {
        if ($organization->onboarding_status !== 'pending_approval') {
            throw ValidationException::withMessages([
                'institution' => ['Only pending applications can be approved.'],
            ]);
        }

        $data = $request->validate([
            'plan' => ['nullable', Rule::in(Organization::PLANS)],
            'trial_days' => ['nullable', 'integer', 'min:0', 'max:90'],
        ]);

        $trialDays = (int) ($data['trial_days'] ?? config('billing.trial_days', 14));

        DB::transaction(function () use ($organization, $request, $data, $trialDays) {
            $organization->update([
                'onboarding_status' => 'approved',
                'is_active' => true,
                'approved_at' => now(),
                'approved_by' => $request->user()->id,
                'rejection_reason' => null,
                'plan' => $data['plan'] ?? $organization->plan ?? 'starter',
                'subscription_status' => $trialDays > 0 ? 'trialing' : 'none',
                'trial_ends_at' => $trialDays > 0 ? now()->addDays($trialDays) : null,
            ]);

            User::query()
                ->where('organization_id', $organization->id)
                ->update(['is_active' => true]);
        });

        $applicant = User::query()
            ->where('organization_id', $organization->id)
            ->orderBy('id')
            ->first();

        if ($applicant) {
            Mail::to($applicant->email)->send(new InstitutionApplicationApproved(
                $organization->fresh(),
                $applicant,
                url('/app/auth/login?org='.$organization->code)
            ));
        }

        app(AuditLogger::class)->log('platform.institution.approved', $organization, null, [
            'plan' => $organization->fresh()->plan,
        ], $request);

        return response()->json([
            'message' => 'Institution approved. Approval email sent.',
            'institution' => $organization->fresh()->loadCount(['users', 'assets', 'contracts'])->toPlatformArray(),
        ]);
    }

    public function reject(Request $request, Organization $organization): JsonResponse
    {
        if ($organization->onboarding_status !== 'pending_approval') {
            throw ValidationException::withMessages([
                'institution' => ['Only pending applications can be rejected.'],
            ]);
        }

        $data = $request->validate([
            'reason' => ['nullable', 'string', 'max:1000'],
        ]);

        $organization->update([
            'onboarding_status' => 'rejected',
            'is_active' => false,
            'rejection_reason' => $data['reason'] ?? null,
            'approved_at' => null,
            'approved_by' => $request->user()->id,
        ]);

        User::query()
            ->where('organization_id', $organization->id)
            ->update(['is_active' => false]);

        $applicant = User::query()
            ->where('organization_id', $organization->id)
            ->orderBy('id')
            ->first();

        if ($applicant) {
            Mail::to($applicant->email)->send(new InstitutionApplicationRejected(
                $organization->fresh(),
                $applicant,
                $data['reason'] ?? null
            ));
        }

        app(AuditLogger::class)->log('platform.institution.rejected', $organization, null, [
            'reason' => $data['reason'] ?? null,
        ], $request);

        return response()->json([
            'message' => 'Application rejected. Notification email sent.',
            'institution' => $organization->fresh()->loadCount(['users', 'assets', 'contracts'])->toPlatformArray(),
        ]);
    }

    public function lock(Request $request, Organization $organization): JsonResponse
    {
        $data = $request->validate([
            'reason' => ['required', 'string', 'max:255'],
        ]);

        if ($organization->isLocked()) {
            throw ValidationException::withMessages([
                'institution' => ['Institution is already locked.'],
            ]);
        }

        $organization->update([
            'locked_at' => now(),
            'locked_reason' => $data['reason'],
            'locked_by' => $request->user()->id,
        ]);

        app(AuditLogger::class)->log('platform.institution.locked', $organization, null, [
            'reason' => $data['reason'],
        ], $request);

        return response()->json([
            'message' => 'Institution locked.',
            'institution' => $organization->fresh()->loadCount(['users', 'assets', 'contracts'])->toPlatformArray(),
        ]);
    }

    public function unlock(Request $request, Organization $organization): JsonResponse
    {
        if (! $organization->isLocked()) {
            throw ValidationException::withMessages([
                'institution' => ['Institution is not locked.'],
            ]);
        }

        $organization->update([
            'locked_at' => null,
            'locked_reason' => null,
            'locked_by' => null,
        ]);

        app(AuditLogger::class)->log('platform.institution.unlocked', $organization, null, null, $request);

        return response()->json([
            'message' => 'Institution unlocked.',
            'institution' => $organization->fresh()->loadCount(['users', 'assets', 'contracts'])->toPlatformArray(),
        ]);
    }
}
