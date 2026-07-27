<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Vendor;
use App\Support\Tenant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class VendorController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $vendors = Vendor::query()
            ->withCount('contracts')
            ->when($request->boolean('active_only'), fn ($q) => $q->where('is_active', true))
            ->when(Tenant::isVendorUser(), fn ($q) => $q->whereKey(Tenant::vendorId()))
            ->when($request->filled('search'), function ($q) use ($request) {
                $term = '%'.$request->string('search').'%';
                $q->where(function ($inner) use ($term) {
                    $inner->where('name', 'like', $term)
                        ->orWhere('code', 'like', $term)
                        ->orWhere('contact_person', 'like', $term);
                });
            })
            ->orderBy('name')
            ->paginate((int) $request->integer('per_page', 50));

        return response()->json($vendors);
    }

    public function store(Request $request): JsonResponse
    {
        $orgId = Tenant::id();
        abort_unless($orgId, 403, 'Institution context required.');

        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'code' => [
                'nullable',
                'string',
                'max:50',
                Rule::unique('vendors', 'code')->where(fn ($q) => $q->where('organization_id', $orgId)),
            ],
            'contact_person' => ['nullable', 'string', 'max:150'],
            'email' => ['nullable', 'email', 'max:150'],
            'phone' => ['nullable', 'string', 'max:50'],
            'address' => ['nullable', 'string'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $vendor = Vendor::create([
            ...$data,
            'organization_id' => $orgId,
            'is_active' => $data['is_active'] ?? true,
        ]);

        return response()->json([
            'message' => 'Vendor created.',
            'vendor' => $vendor,
        ], 201);
    }

    public function update(Request $request, Vendor $vendor): JsonResponse
    {
        $orgId = Tenant::id();
        abort_unless($orgId && $vendor->organization_id === $orgId, 404);

        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
            'code' => [
                'nullable',
                'string',
                'max:50',
                Rule::unique('vendors', 'code')
                    ->where(fn ($q) => $q->where('organization_id', $orgId))
                    ->ignore($vendor->id),
            ],
            'contact_person' => ['nullable', 'string', 'max:150'],
            'email' => ['nullable', 'email', 'max:150'],
            'phone' => ['nullable', 'string', 'max:50'],
            'address' => ['nullable', 'string'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $vendor->update($data);

        return response()->json([
            'message' => 'Vendor updated.',
            'vendor' => $vendor->fresh(),
        ]);
    }
}
