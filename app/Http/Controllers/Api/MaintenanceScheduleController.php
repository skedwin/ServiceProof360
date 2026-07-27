<?php

namespace App\Http\Controllers\Api;

use App\Support\Tenant;
use App\Http\Controllers\Controller;
use App\Models\MaintenanceSchedule;
use App\Models\Organization;
use App\Services\PlanningYearService;
use App\Services\PreventiveMaintenanceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class MaintenanceScheduleController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $orgId = Tenant::id();

        $schedules = MaintenanceSchedule::query()
            ->with([
                'asset:id,asset_tag,serial_number',
                'contract:id,contract_number,title',
                'defaultTechnician:id,name',
            ])
            ->when($orgId, fn ($q) => $q->where('organization_id', $orgId))
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->string('status')))
            ->orderBy('next_due_date')
            ->paginate((int) $request->integer('per_page', 50));

        return response()->json($schedules);
    }

    public function store(Request $request): JsonResponse
    {
        $orgId = Tenant::id();

        $data = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'frequency' => ['required', Rule::in(['monthly', 'quarterly', 'biannual', 'annual'])],
            'contract_id' => [
                'nullable',
                Rule::exists('contracts', 'id')->where(fn ($q) => $q->where('organization_id', $orgId)),
            ],
            'asset_id' => [
                'nullable',
                Rule::exists('assets', 'id')->where(fn ($q) => $q->where('organization_id', $orgId)),
            ],
            'start_date' => ['required', 'date'],
            'next_due_date' => ['nullable', 'date'],
            'notes' => ['nullable', 'string'],
            'status' => ['nullable', Rule::in(['active', 'paused', 'completed'])],
            'default_technician_id' => [
                'nullable',
                Rule::exists('users', 'id')->where(fn ($q) => $q->where('organization_id', $orgId)),
            ],
        ]);

        $interval = PreventiveMaintenanceService::intervalForFrequency($data['frequency']);

        $schedule = MaintenanceSchedule::create([
            ...$data,
            'organization_id' => $orgId,
            'interval_months' => $interval,
            'next_due_date' => $data['next_due_date'] ?? $data['start_date'],
            'status' => $data['status'] ?? 'active',
            'created_by' => $request->user()->id,
        ]);

        return response()->json([
            'message' => 'Maintenance schedule created.',
            'schedule' => $schedule->load(['asset', 'contract', 'defaultTechnician:id,name']),
        ], 201);
    }

    public function yearPlanPreview(Request $request, PlanningYearService $planning): JsonResponse
    {
        $org = Organization::query()->find(Tenant::id());
        $data = $request->validate([
            'frequency' => ['required', Rule::in(['monthly', 'quarterly', 'biannual', 'annual'])],
        ]);

        return response()->json($planning->previewPayload($org, $data['frequency']));
    }

    public function storeYearPlan(Request $request, PlanningYearService $planning): JsonResponse
    {
        $orgId = Tenant::id();
        $org = Organization::query()->findOrFail($orgId);

        $data = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'frequency' => ['required', Rule::in(['monthly', 'quarterly', 'biannual', 'annual'])],
            'contract_id' => [
                'nullable',
                Rule::exists('contracts', 'id')->where(fn ($q) => $q->where('organization_id', $orgId)),
            ],
            'asset_id' => [
                'nullable',
                Rule::exists('assets', 'id')->where(fn ($q) => $q->where('organization_id', $orgId)),
            ],
            'notes' => ['nullable', 'string'],
            'status' => ['nullable', Rule::in(['active', 'paused', 'completed'])],
            'default_technician_id' => [
                'nullable',
                Rule::exists('users', 'id')->where(fn ($q) => $q->where('organization_id', $orgId)),
            ],
        ]);

        $preview = $planning->previewPayload($org, $data['frequency']);
        $status = $data['status'] ?? 'active';
        $annualInterval = PreventiveMaintenanceService::intervalForFrequency('annual');

        $created = DB::transaction(function () use ($data, $preview, $orgId, $request, $status, $annualInterval) {
            $rows = new \Illuminate\Database\Eloquent\Collection;

            foreach ($preview['periods'] as $period) {
                $rows->push(MaintenanceSchedule::create([
                    'organization_id' => $orgId,
                    'contract_id' => $data['contract_id'] ?? null,
                    'asset_id' => $data['asset_id'] ?? null,
                    'title' => $data['title'].' — '.$period['label'],
                    'frequency' => 'annual',
                    'plan_frequency' => $data['frequency'],
                    'period_label' => $period['label'],
                    'interval_months' => $annualInterval,
                    'start_date' => $preview['year_start'],
                    'next_due_date' => $period['date'],
                    'status' => $status,
                    'notes' => $data['notes'] ?? null,
                    'default_technician_id' => $data['default_technician_id'] ?? null,
                    'created_by' => $request->user()->id,
                ]));
            }

            return $rows;
        });

        $created->load(['asset', 'contract', 'defaultTechnician:id,name']);

        return response()->json([
            'message' => $created->count().' period schedule(s) created for '.$preview['year_label'].'.',
            'year_label' => $preview['year_label'],
            'planning_year_type' => $preview['planning_year_type'],
            'schedules' => $created,
        ], 201);
    }

    public function show(Request $request, MaintenanceSchedule $schedule): JsonResponse
    {
        $this->authorizeOrg($request, $schedule);

        return response()->json([
            'schedule' => $schedule->load(['asset', 'contract', 'creator:id,name', 'defaultTechnician:id,name']),
        ]);
    }

    public function update(Request $request, MaintenanceSchedule $schedule): JsonResponse
    {
        $this->authorizeOrg($request, $schedule);
        $orgId = $schedule->organization_id;

        $data = $request->validate([
            'title' => ['sometimes', 'string', 'max:255'],
            'frequency' => ['sometimes', Rule::in(['monthly', 'quarterly', 'biannual', 'annual'])],
            'contract_id' => [
                'nullable',
                Rule::exists('contracts', 'id')->where(fn ($q) => $q->where('organization_id', $orgId)),
            ],
            'asset_id' => [
                'nullable',
                Rule::exists('assets', 'id')->where(fn ($q) => $q->where('organization_id', $orgId)),
            ],
            'start_date' => ['sometimes', 'date'],
            'next_due_date' => ['nullable', 'date'],
            'notes' => ['nullable', 'string'],
            'status' => ['nullable', Rule::in(['active', 'paused', 'completed'])],
            'default_technician_id' => [
                'nullable',
                Rule::exists('users', 'id')->where(fn ($q) => $q->where('organization_id', $orgId)),
            ],
            'period_label' => ['nullable', 'string', 'max:100'],
            'plan_frequency' => ['nullable', Rule::in(['monthly', 'quarterly', 'biannual', 'annual'])],
        ]);

        if (isset($data['frequency'])) {
            $data['interval_months'] = PreventiveMaintenanceService::intervalForFrequency($data['frequency']);
        }

        $schedule->update($data);

        return response()->json([
            'message' => 'Schedule updated.',
            'schedule' => $schedule->fresh(['asset', 'contract', 'defaultTechnician:id,name']),
        ]);
    }

    public function destroy(Request $request, MaintenanceSchedule $schedule): JsonResponse
    {
        $this->authorizeOrg($request, $schedule);

        $blockers = $schedule->deletionBlockers();
        if ($blockers !== []) {
            return response()->json([
                'message' => $blockers[0],
                'errors' => ['schedule' => $blockers],
            ], 422);
        }

        $schedule->delete();

        return response()->json([
            'message' => 'Schedule deleted.',
        ]);
    }

    public function generate(Request $request, MaintenanceSchedule $schedule, PreventiveMaintenanceService $service): JsonResponse
    {
        $this->authorizeOrg($request, $schedule);

        $data = $request->validate([
            'assignment_mode' => ['nullable', Rule::in(['auto', 'manual', 'schedule'])],
            'technician_id' => [
                'nullable',
                Rule::exists('users', 'id')->where(fn ($q) => $q->where('organization_id', $schedule->organization_id)),
            ],
        ]);

        $mode = $data['assignment_mode'] ?? 'schedule';
        $techId = $mode === 'manual' ? ($data['technician_id'] ?? null) : null;
        $forceAuto = $mode === 'auto';

        $tickets = $service->generateForSchedule($schedule, true, $techId, $forceAuto);
        $jobs = $tickets->filter(fn ($t) => $t->jobCard)->count();

        return response()->json([
            'message' => $tickets->count().' preventive ticket(s) and '.$jobs.' job card(s) generated.',
            'tickets' => $tickets,
            'schedule' => $schedule->fresh(['asset', 'contract', 'defaultTechnician:id,name']),
        ]);
    }

    public function generateDue(Request $request, PreventiveMaintenanceService $service): JsonResponse
    {
        $orgId = Tenant::id();

        $data = $request->validate([
            'assignment_mode' => ['nullable', Rule::in(['auto', 'manual', 'schedule'])],
            'technician_id' => [
                'nullable',
                Rule::exists('users', 'id')->where(fn ($q) => $q->where('organization_id', $orgId)),
            ],
        ]);

        $mode = $data['assignment_mode'] ?? 'schedule';
        $techId = $mode === 'manual' ? ($data['technician_id'] ?? null) : null;
        $forceAuto = $mode === 'auto';

        $tickets = $service->generateDue($orgId, null, $techId, $forceAuto);
        $jobs = $tickets->filter(fn ($t) => $t->jobCard)->count();

        return response()->json([
            'message' => $tickets->count().' preventive ticket(s) and '.$jobs.' job card(s) generated from due schedules.',
            'tickets' => $tickets,
        ]);
    }

    private function authorizeOrg(Request $request, MaintenanceSchedule $schedule): void
    {
        $orgId = Tenant::id();
        if ($orgId && $schedule->organization_id !== $orgId) {
            abort(404);
        }
    }
}
