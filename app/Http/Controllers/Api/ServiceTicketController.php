<?php

namespace App\Http\Controllers\Api;

use App\Support\Tenant;
use App\Http\Controllers\Controller;
use App\Models\Asset;
use App\Models\ServiceTicket;
use App\Services\JobCardWorkflow;
use App\Services\SlaTracker;
use App\Services\TechnicianAssignmentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ServiceTicketController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $orgId = Tenant::id();

        $tickets = ServiceTicket::query()
            ->with([
                'asset:id,asset_tag,serial_number',
                'assignee:id,name',
                'reporter:id,name',
                'jobCard:id,service_ticket_id,job_number,status',
            ])
            ->forVendorUser()
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->string('status')))
            ->when($request->filled('sla'), function ($q) use ($request) {
                $sla = (string) $request->string('sla');
                $q->whereNotNull('due_at')
                    ->whereNotIn('status', ['closed', 'resolved', 'cancelled']);
                if ($sla === 'breached') {
                    $q->where('due_at', '<', now());
                } elseif ($sla === 'due_soon') {
                    $q->where('due_at', '>=', now())
                        ->where('due_at', '<=', now()->addHours(4));
                } elseif ($sla === 'on_track') {
                    $q->where('due_at', '>', now()->addHours(4));
                }
            })
            ->when($request->filled('search'), function ($q) use ($request) {
                $term = '%'.$request->string('search').'%';
                $q->where(function ($inner) use ($term) {
                    $inner->where('ticket_number', 'like', $term)
                        ->orWhere('title', 'like', $term);
                });
            })
            ->latest()
            ->paginate((int) $request->integer('per_page', 20));

        $tracker = app(SlaTracker::class);
        $tickets->getCollection()->transform(function (ServiceTicket $ticket) use ($tracker) {
            $ticket->setAttribute('sla', $tracker->forTicket($ticket));

            return $ticket;
        });

        return response()->json($tickets);
    }

    public function store(Request $request, JobCardWorkflow $workflow, TechnicianAssignmentService $assignment): JsonResponse
    {
        $orgId = Tenant::id();

        $data = $request->validate([
            'asset_id' => [
                'required',
                Rule::exists('assets', 'id')->where(fn ($q) => $q->where('organization_id', $orgId)),
            ],
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'type' => ['nullable', Rule::in(['corrective', 'preventive'])],
            'priority' => ['nullable', Rule::in(['low', 'medium', 'high', 'critical'])],
            'fault_category' => ['nullable', 'string', 'max:100'],
            'assignment_mode' => ['nullable', Rule::in(['manual', 'auto', 'none'])],
            'assigned_to' => [
                'nullable',
                Rule::exists('users', 'id')->where(fn ($q) => $q->where('organization_id', $orgId)),
            ],
            'due_at' => ['nullable', 'date'],
            'create_job_card' => ['sometimes', 'boolean'],
        ]);

        $mode = $data['assignment_mode'] ?? (! empty($data['assigned_to']) ? 'manual' : 'none');
        $assigneeId = match ($mode) {
            'manual' => $assignment->resolve($orgId, $data['assigned_to'] ?? null, false),
            'auto' => $assignment->pickLeastLoaded($orgId),
            default => null,
        };

        $asset = Asset::findOrFail($data['asset_id']);
        $contract = $asset->activeContract();

        $dueAt = $data['due_at'] ?? null;
        if (! $dueAt && $contract?->sla_resolution_hours) {
            $dueAt = now()->addHours($contract->sla_resolution_hours);
        }

        $ticket = ServiceTicket::create([
            'organization_id' => $orgId,
            'asset_id' => $asset->id,
            'contract_id' => $contract?->id,
            'reported_by' => $request->user()->id,
            'assigned_to' => $assigneeId,
            'ticket_number' => $workflow->nextTicketNumber($orgId),
            'type' => $data['type'] ?? 'corrective',
            'priority' => $data['priority'] ?? 'medium',
            'status' => $assigneeId ? 'assigned' : 'open',
            'title' => $data['title'],
            'description' => $data['description'] ?? null,
            'fault_category' => $data['fault_category'] ?? null,
            'due_at' => $dueAt,
            'assigned_at' => $assigneeId ? now() : null,
        ]);

        $jobCard = null;
        if ($request->boolean('create_job_card', true) && $ticket->assigned_to) {
            $jobCard = $workflow->createFromTicket($ticket);
        }

        return response()->json([
            'message' => 'Ticket created successfully.',
            'ticket' => $ticket->load(['asset', 'assignee', 'jobCard']),
            'job_card' => $jobCard,
        ], 201);
    }

    public function show(Request $request, ServiceTicket $ticket): JsonResponse
    {
        $this->authorizeOrg($request, $ticket);

        $ticket->load([
            'asset.category',
            'asset.location',
            'contract.vendor',
            'assignee:id,name,email',
            'reporter:id,name,email',
            'jobCard.evidences',
            'jobCard.approvals',
            'jobCard.technician:id,name',
        ]);

        $ticket->setAttribute('sla', app(SlaTracker::class)->forTicket($ticket));

        return response()->json(['ticket' => $ticket]);
    }

    public function update(
        Request $request,
        ServiceTicket $ticket,
        JobCardWorkflow $workflow,
        TechnicianAssignmentService $assignment
    ): JsonResponse {
        $this->authorizeOrg($request, $ticket);
        $orgId = $ticket->organization_id;

        $data = $request->validate([
            'title' => ['sometimes', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'priority' => ['nullable', Rule::in(['low', 'medium', 'high', 'critical'])],
            'status' => ['nullable', Rule::in(['open', 'assigned', 'in_progress', 'resolved', 'closed', 'cancelled'])],
            'fault_category' => ['nullable', 'string', 'max:100'],
            'assignment_mode' => ['nullable', Rule::in(['manual', 'auto'])],
            'assigned_to' => [
                'nullable',
                Rule::exists('users', 'id')->where(fn ($q) => $q->where('organization_id', $orgId)),
            ],
            'due_at' => ['nullable', 'date'],
            'create_job_card' => ['sometimes', 'boolean'],
        ]);

        if (($data['assignment_mode'] ?? null) === 'auto') {
            $data['assigned_to'] = $assignment->pickLeastLoaded($orgId);
        }

        if (array_key_exists('assigned_to', $data) && $data['assigned_to'] && $ticket->assigned_to !== $data['assigned_to']) {
            $data['assigned_at'] = now();
            if ($ticket->status === 'open') {
                $data['status'] = 'assigned';
            }
        }

        $ticket->update(collect($data)->except(['create_job_card', 'assignment_mode'])->all());

        $jobCard = $ticket->jobCard;
        if ($jobCard && ! empty($data['assigned_to']) && $jobCard->technician_id !== (int) $data['assigned_to']) {
            $jobCard = $workflow->assignTechnician($jobCard, (int) $data['assigned_to']);
        } elseif ($request->boolean('create_job_card', true) && ! $jobCard && $ticket->assigned_to && $ticket->asset_id) {
            $jobCard = $workflow->createFromTicket($ticket->fresh(), $ticket->assigned_to);
        }

        return response()->json([
            'message' => 'Ticket updated successfully.',
            'ticket' => $ticket->fresh(['asset', 'assignee', 'jobCard.technician']),
            'job_card' => $jobCard,
        ]);
    }

    public function technicians(Request $request, TechnicianAssignmentService $assignment): JsonResponse
    {
        $orgId = Tenant::id();

        return response()->json([
            'data' => $assignment->listWithWorkload($orgId),
        ]);
    }

    private function authorizeOrg(Request $request, ServiceTicket $ticket): void
    {
        $orgId = Tenant::id();
        if ($orgId && $ticket->organization_id !== $orgId) {
            abort(404);
        }

        $ticket->assertAccessibleToCurrentUser();
    }
}
