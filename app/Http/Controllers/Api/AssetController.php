<?php

namespace App\Http\Controllers\Api;

use App\Support\Tenant;
use App\Http\Controllers\Controller;
use App\Models\Asset;
use App\Models\AssetHistory;
use App\Services\AssetVerificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class AssetController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $orgId = Tenant::id();

        $assets = Asset::query()
            ->with(['category:id,name', 'department:id,name', 'location:id,name'])
            ->when($orgId, fn ($q) => $q->where('organization_id', $orgId))
            ->when($request->filled('search'), function ($q) use ($request) {
                $term = '%'.$request->string('search').'%';
                $q->where(function ($inner) use ($term) {
                    $inner->where('asset_tag', 'like', $term)
                        ->orWhere('serial_number', 'like', $term)
                        ->orWhere('model', 'like', $term)
                        ->orWhere('manufacturer', 'like', $term);
                });
            })
            ->latest()
            ->paginate((int) $request->integer('per_page', 15));

        return response()->json($assets);
    }

    public function store(Request $request): JsonResponse
    {
        $orgId = Tenant::id();

        $data = $request->validate([
            'asset_tag' => [
                'required', 'string', 'max:100',
                Rule::unique('assets', 'asset_tag')->where(fn ($q) => $q->where('organization_id', $orgId)),
            ],
            'serial_number' => [
                'required', 'string', 'max:150',
                Rule::unique('assets', 'serial_number')->where(fn ($q) => $q->where('organization_id', $orgId)),
            ],
            'asset_category_id' => ['nullable', 'exists:asset_categories,id'],
            'department_id' => ['nullable', 'exists:departments,id'],
            'location_id' => ['nullable', 'exists:locations,id'],
            'model' => ['nullable', 'string', 'max:150'],
            'manufacturer' => ['nullable', 'string', 'max:150'],
            'purchase_date' => ['nullable', 'date'],
            'warranty_expiry' => ['nullable', 'date', 'after_or_equal:purchase_date'],
            'status' => ['nullable', Rule::in(['active', 'transferred', 'retired'])],
            'notes' => ['nullable', 'string'],
        ]);

        $asset = Asset::create([
            ...$data,
            'organization_id' => $orgId,
            'status' => $data['status'] ?? 'active',
        ]);

        AssetHistory::create([
            'asset_id' => $asset->id,
            'user_id' => $request->user()->id,
            'event' => 'created',
            'notes' => 'Asset registered',
        ]);

        return response()->json([
            'message' => 'Asset registered successfully.',
            'asset' => $asset->load(['category', 'department', 'location']),
        ], 201);
    }

    public function show(Request $request, Asset $asset): JsonResponse
    {
        $this->authorizeOrg($request, $asset);

        $asset->load(['category', 'department', 'location', 'contracts.vendor', 'histories.user:id,name']);

        $verification = app(AssetVerificationService::class)->verify($asset);

        return response()->json([
            'asset' => $asset,
            'verification' => [
                'status' => $verification['status'],
                'color' => $verification['color'],
                'checks' => $verification['checks'],
                'contract' => $verification['contract'],
            ],
        ]);
    }

    public function update(Request $request, Asset $asset): JsonResponse
    {
        $this->authorizeOrg($request, $asset);
        $orgId = $asset->organization_id;

        $data = $request->validate([
            'asset_tag' => [
                'sometimes', 'string', 'max:100',
                Rule::unique('assets', 'asset_tag')
                    ->ignore($asset->id)
                    ->where(fn ($q) => $q->where('organization_id', $orgId)),
            ],
            'serial_number' => [
                'sometimes', 'string', 'max:150',
                Rule::unique('assets', 'serial_number')
                    ->ignore($asset->id)
                    ->where(fn ($q) => $q->where('organization_id', $orgId)),
            ],
            'asset_category_id' => ['nullable', 'exists:asset_categories,id'],
            'department_id' => ['nullable', 'exists:departments,id'],
            'location_id' => ['nullable', 'exists:locations,id'],
            'model' => ['nullable', 'string', 'max:150'],
            'manufacturer' => ['nullable', 'string', 'max:150'],
            'purchase_date' => ['nullable', 'date'],
            'warranty_expiry' => ['nullable', 'date'],
            'status' => ['nullable', Rule::in(['active', 'transferred', 'retired'])],
            'notes' => ['nullable', 'string'],
        ]);

        $before = $asset->only(array_keys($data));
        $asset->update($data);

        AssetHistory::create([
            'asset_id' => $asset->id,
            'user_id' => $request->user()->id,
            'event' => 'updated',
            'changes' => ['before' => $before, 'after' => $asset->only(array_keys($data))],
        ]);

        return response()->json([
            'message' => 'Asset updated successfully.',
            'asset' => $asset->fresh(['category', 'department', 'location']),
        ]);
    }

    public function scan(Request $request, AssetVerificationService $verifier): JsonResponse
    {
        $data = $request->validate([
            'qr_token' => ['required', 'string'],
        ]);

        $result = $verifier->verifyByQrToken(
            $data['qr_token'],
            Tenant::id()
        );

        return response()->json([
            'status' => $result['status'],
            'color' => $result['color'],
            'checks' => $result['checks'],
            'asset' => $result['asset'],
            'contract' => $result['contract'],
        ]);
    }

    private function authorizeOrg(Request $request, Asset $asset): void
    {
        $orgId = Tenant::id();

        if ($orgId && $asset->organization_id !== $orgId) {
            abort(404);
        }
    }
}
