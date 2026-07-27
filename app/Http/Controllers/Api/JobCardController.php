<?php

namespace App\Http\Controllers\Api;

use App\Support\Tenant;
use App\Http\Controllers\Controller;
use App\Models\JobCard;
use App\Models\ServiceEvidence;
use App\Models\ServiceTicket;
use App\Services\JobCardWorkflow;
use App\Services\TechnicianAssignmentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class JobCardController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $orgId = Tenant::id();

        $jobs = JobCard::query()
            ->with([
                'asset:id,asset_tag,serial_number',
                'technician:id,name',
                'ticket:id,ticket_number,title,priority',
                'approvals',
            ])
            ->forVendorUser()
            ->when($request->boolean('mine'), fn ($q) => $q->where('technician_id', $request->user()->id))
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->string('status')))
            ->when($request->filled('search'), function ($q) use ($request) {
                $term = '%'.$request->string('search').'%';
                $q->where(function ($inner) use ($term) {
                    $inner->where('job_number', 'like', $term)
                        ->orWhereHas('asset', fn ($a) => $a->where('asset_tag', 'like', $term));
                });
            })
            ->latest()
            ->paginate((int) $request->integer('per_page', 20));

        return response()->json($jobs);
    }

    public function store(
        Request $request,
        JobCardWorkflow $workflow,
        TechnicianAssignmentService $assignment
    ): JsonResponse {
        $orgId = Tenant::id();

        $data = $request->validate([
            'service_ticket_id' => [
                'required',
                Rule::exists('service_tickets', 'id')->where(fn ($q) => $q->where('organization_id', $orgId)),
            ],
            'assignment_mode' => ['nullable', Rule::in(['manual', 'auto'])],
            'technician_id' => [
                'nullable',
                Rule::exists('users', 'id')->where(fn ($q) => $q->where('organization_id', $orgId)),
            ],
        ]);

        $mode = $data['assignment_mode'] ?? (! empty($data['technician_id']) ? 'manual' : 'auto');
        $techId = match ($mode) {
            'manual' => $assignment->resolve($orgId, $data['technician_id'] ?? null, false),
            default => $data['technician_id']
                ?? $assignment->pickLeastLoaded($orgId),
        };

        $ticket = ServiceTicket::findOrFail($data['service_ticket_id']);
        $job = $workflow->createFromTicket($ticket, $techId);

        return response()->json([
            'message' => 'Job card created successfully.',
            'job_card' => $job->load(['asset', 'technician', 'ticket', 'approvals', 'evidences']),
        ], 201);
    }

    public function assign(
        Request $request,
        JobCard $jobCard,
        JobCardWorkflow $workflow,
        TechnicianAssignmentService $assignment
    ): JsonResponse {
        $this->authorizeOrg($request, $jobCard);
        $orgId = $jobCard->organization_id;

        $data = $request->validate([
            'assignment_mode' => ['nullable', Rule::in(['manual', 'auto'])],
            'technician_id' => [
                'nullable',
                Rule::exists('users', 'id')->where(fn ($q) => $q->where('organization_id', $orgId)),
            ],
        ]);

        $mode = $data['assignment_mode'] ?? 'manual';
        $techId = $mode === 'auto'
            ? $assignment->pickLeastLoaded($orgId)
            : $assignment->resolve($orgId, $data['technician_id'] ?? null, false);

        if (! $techId) {
            return response()->json(['message' => 'No available technician to assign.'], 422);
        }

        $job = $workflow->assignTechnician($jobCard, $techId);

        return response()->json([
            'message' => 'Job card assigned to '.$job->technician?->name.'.',
            'job_card' => $job->load(['asset', 'technician', 'ticket', 'approvals', 'evidences']),
        ]);
    }

    public function show(Request $request, JobCard $jobCard): JsonResponse
    {
        $this->authorizeOrg($request, $jobCard);

        $jobCard->load([
            'asset.category',
            'asset.location',
            'contract.vendor',
            'technician:id,name,email',
            'ticket.reporter:id,name',
            'evidences.uploader:id,name',
            'approvals.approver:id,name',
        ]);

        return response()->json(['job_card' => $jobCard]);
    }

    public function update(Request $request, JobCard $jobCard): JsonResponse
    {
        $this->authorizeOrg($request, $jobCard);

        $data = $request->validate([
            'work_performed' => ['nullable', 'string'],
            'findings' => ['nullable', 'string'],
            'recommendations' => ['nullable', 'string'],
            'parts_replaced' => ['nullable', 'string'],
            'service_date' => ['nullable', 'date'],
        ]);

        $jobCard->update($data);

        return response()->json([
            'message' => 'Job card updated successfully.',
            'job_card' => $jobCard->fresh(['asset', 'technician', 'evidences', 'approvals']),
        ]);
    }

    public function transition(Request $request, JobCard $jobCard, JobCardWorkflow $workflow): JsonResponse
    {
        $this->authorizeOrg($request, $jobCard);

        $data = $request->validate([
            'to' => ['required', 'string', Rule::in(JobCard::STATUSES)],
            'work_performed' => ['nullable', 'string'],
            'findings' => ['nullable', 'string'],
            'recommendations' => ['nullable', 'string'],
            'parts_replaced' => ['nullable', 'string'],
            'reason' => ['nullable', 'string'],
            'decision' => ['nullable', Rule::in(['approved', 'rejected'])],
            'approver_name' => ['nullable', 'string', 'max:150'],
            'approver_designation' => ['nullable', 'string', 'max:150'],
            'comments' => ['nullable', 'string'],
            'signature_data' => ['nullable', 'string'],
        ]);

        $payload = collect($data)->except('to')->all();
        $payload['approver_id'] = $request->user()->id;

        if (in_array($data['to'], ['awaiting_ict', 'closed'], true) && empty($payload['approver_name'])) {
            $payload['approver_name'] = $request->user()->name;
        }

        $job = $workflow->transition($jobCard, $data['to'], $payload);

        return response()->json([
            'message' => 'Job card transitioned successfully.',
            'job_card' => $job,
        ]);
    }

    public function storeEvidence(Request $request, JobCard $jobCard): JsonResponse
    {
        $this->authorizeOrg($request, $jobCard);

        if (in_array($jobCard->status, ['closed', 'cancelled'], true)) {
            abort(422, 'Cannot add evidence to a closed or cancelled job card.');
        }

        $data = $request->validate([
            'type' => ['required', Rule::in(['before', 'after'])],
            'photo' => ['required', 'image', 'max:5120'],
            'latitude' => ['nullable', 'numeric'],
            'longitude' => ['nullable', 'numeric'],
            'captured_at' => ['nullable', 'date'],
            'notes' => ['nullable', 'string'],
        ]);

        $path = $request->file('photo')->store('evidence/'.$jobCard->id, 'public');

        $evidence = ServiceEvidence::create([
            'job_card_id' => $jobCard->id,
            'uploaded_by' => $request->user()->id,
            'type' => $data['type'],
            'file_path' => $path,
            'original_name' => $request->file('photo')->getClientOriginalName(),
            'mime_type' => $request->file('photo')->getMimeType(),
            'file_size' => $request->file('photo')->getSize(),
            'latitude' => $data['latitude'] ?? null,
            'longitude' => $data['longitude'] ?? null,
            'captured_at' => $data['captured_at'] ?? now(),
            'notes' => $data['notes'] ?? null,
        ]);

        return response()->json([
            'message' => 'Evidence uploaded successfully.',
            'evidence' => $evidence,
        ], 201);
    }

    public function destroyEvidence(Request $request, JobCard $jobCard, ServiceEvidence $evidence): JsonResponse
    {
        $this->authorizeOrg($request, $jobCard);

        if ($evidence->job_card_id !== $jobCard->id) {
            abort(404);
        }

        if ($evidence->file_path) {
            Storage::disk('public')->delete($evidence->file_path);
        }

        $evidence->delete();

        return response()->json(['message' => 'Evidence deleted.']);
    }

    public function approvalsInbox(Request $request): JsonResponse
    {
        $jobs = JobCard::query()
            ->with(['asset:id,asset_tag,serial_number', 'technician:id,name', 'approvals'])
            ->forVendorUser()
            ->whereIn('status', ['awaiting_user', 'awaiting_ict'])
            ->latest()
            ->paginate((int) $request->integer('per_page', 20));

        return response()->json($jobs);
    }

    public function approve(Request $request, JobCard $jobCard, JobCardWorkflow $workflow): JsonResponse
    {
        $this->authorizeOrg($request, $jobCard);

        if (! in_array($jobCard->status, ['awaiting_user', 'awaiting_ict'], true)) {
            abort(422, 'This job card is not awaiting approval.');
        }

        $data = $request->validate([
            'decision' => ['required', Rule::in(['approved', 'rejected'])],
            'approver_name' => ['nullable', 'string', 'max:150'],
            'approver_designation' => ['nullable', 'string', 'max:150'],
            'comments' => ['nullable', 'string'],
            'signature_data' => ['nullable', 'string'],
        ]);

        $to = $data['decision'] === 'rejected'
            ? 'rejected'
            : ($jobCard->status === 'awaiting_user' ? 'awaiting_ict' : 'closed');

        $payload = [
            ...$data,
            'approver_id' => $request->user()->id,
            'approver_name' => $data['approver_name'] ?? $request->user()->name,
            'from_role' => $jobCard->status === 'awaiting_user' ? 'end_user' : 'ict_officer',
        ];

        $job = $workflow->transition($jobCard, $to, $payload);

        return response()->json([
            'message' => $data['decision'] === 'approved'
                ? 'Approval recorded successfully.'
                : 'Job card rejected.',
            'job_card' => $job,
        ]);
    }

    private function authorizeOrg(Request $request, JobCard $jobCard): void
    {
        $orgId = Tenant::id();
        if ($orgId && $jobCard->organization_id !== $orgId) {
            abort(404);
        }

        $jobCard->assertAccessibleToCurrentUser();
    }
}
