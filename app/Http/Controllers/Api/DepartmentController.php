<?php

namespace App\Http\Controllers\Api;

use App\Support\Tenant;
use App\Http\Controllers\Controller;
use App\Models\Department;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class DepartmentController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $orgId = Tenant::id();

        $departments = Department::query()
            ->withCount('assets')
            ->when($orgId, fn ($q) => $q->where('organization_id', $orgId))
            ->orderBy('name')
            ->get();

        return response()->json(['data' => $departments]);
    }

    public function store(Request $request): JsonResponse
    {
        $orgId = Tenant::id();

        $data = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'code' => [
                'nullable', 'string', 'max:50',
                Rule::unique('departments', 'code')->where(fn ($q) => $q->where('organization_id', $orgId)),
            ],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $department = Department::create([
            ...$data,
            'organization_id' => $orgId,
            'is_active' => $data['is_active'] ?? true,
        ]);

        return response()->json([
            'message' => 'Department created.',
            'department' => $department,
        ], 201);
    }

    public function update(Request $request, Department $department): JsonResponse
    {
        $this->authorizeOrg($request, $department);
        $orgId = $department->organization_id;

        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:150'],
            'code' => [
                'nullable', 'string', 'max:50',
                Rule::unique('departments', 'code')
                    ->ignore($department->id)
                    ->where(fn ($q) => $q->where('organization_id', $orgId)),
            ],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $department->update($data);

        return response()->json([
            'message' => 'Department updated.',
            'department' => $department->fresh(),
        ]);
    }

    private function authorizeOrg(Request $request, Department $department): void
    {
        $orgId = Tenant::id();
        if ($orgId && $department->organization_id !== $orgId) {
            abort(404);
        }
    }
}
