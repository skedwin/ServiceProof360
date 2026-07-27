<?php

namespace App\Http\Controllers\Api;

use App\Support\Tenant;
use App\Http\Controllers\Controller;
use App\Models\Asset;
use App\Models\AssetCategory;
use App\Models\Department;
use App\Models\Location;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MetaController extends Controller
{
    public function assetFormOptions(Request $request): JsonResponse
    {
        $orgId = Tenant::id();

        return response()->json([
            'categories' => AssetCategory::query()->orderBy('name')->get(['id', 'name']),
            'departments' => Department::query()
                ->when($orgId, fn ($q) => $q->where('organization_id', $orgId))
                ->where('is_active', true)
                ->orderBy('name')
                ->get(['id', 'name']),
            'locations' => Location::query()
                ->when($orgId, fn ($q) => $q->where('organization_id', $orgId))
                ->where('is_active', true)
                ->orderBy('name')
                ->get(['id', 'name']),
        ]);
    }

    public function contractFormOptions(Request $request): JsonResponse
    {
        $orgId = Tenant::id();

        return response()->json([
            'assets' => Asset::query()
                ->when($orgId, fn ($q) => $q->where('organization_id', $orgId))
                ->where('status', 'active')
                ->orderBy('asset_tag')
                ->get(['id', 'asset_tag', 'serial_number', 'model']),
        ]);
    }
}
