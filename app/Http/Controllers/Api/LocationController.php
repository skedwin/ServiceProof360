<?php

namespace App\Http\Controllers\Api;

use App\Support\Tenant;
use App\Http\Controllers\Controller;
use App\Models\Location;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class LocationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $orgId = Tenant::id();

        $locations = Location::query()
            ->withCount('assets')
            ->when($orgId, fn ($q) => $q->where('organization_id', $orgId))
            ->orderBy('name')
            ->get();

        return response()->json(['data' => $locations]);
    }

    public function store(Request $request): JsonResponse
    {
        $orgId = Tenant::id();

        $data = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'building' => ['nullable', 'string', 'max:100'],
            'floor' => ['nullable', 'string', 'max:50'],
            'room' => ['nullable', 'string', 'max:50'],
            'address' => ['nullable', 'string'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $location = Location::create([
            ...$data,
            'organization_id' => $orgId,
            'is_active' => $data['is_active'] ?? true,
        ]);

        return response()->json([
            'message' => 'Location created.',
            'location' => $location,
        ], 201);
    }

    public function update(Request $request, Location $location): JsonResponse
    {
        $this->authorizeOrg($request, $location);

        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:150'],
            'building' => ['nullable', 'string', 'max:100'],
            'floor' => ['nullable', 'string', 'max:50'],
            'room' => ['nullable', 'string', 'max:50'],
            'address' => ['nullable', 'string'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $location->update($data);

        return response()->json([
            'message' => 'Location updated.',
            'location' => $location->fresh(),
        ]);
    }

    private function authorizeOrg(Request $request, Location $location): void
    {
        $orgId = Tenant::id();
        if ($orgId && $location->organization_id !== $orgId) {
            abort(404);
        }
    }
}
