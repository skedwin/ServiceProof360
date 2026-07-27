<?php

namespace App\Http\Controllers\Api;

use App\Support\Tenant;
use App\Http\Controllers\Controller;
use App\Models\Contract;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ContractController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $contracts = Contract::query()
            ->with(['vendor:id,name', 'assets:id,asset_tag,serial_number'])
            ->withCount('assets')
            ->forVendorUser()
            ->when($request->filled('search'), function ($q) use ($request) {
                $term = '%'.$request->string('search').'%';
                $q->where(function ($inner) use ($term) {
                    $inner->where('contract_number', 'like', $term)
                        ->orWhere('title', 'like', $term);
                });
            })
            ->latest()
            ->paginate((int) $request->integer('per_page', 15));

        return response()->json($contracts);
    }

    public function store(Request $request): JsonResponse
    {
        $orgId = Tenant::id();

        $data = $request->validate([
            'vendor_id' => [
                'required',
                Rule::exists('vendors', 'id')->where(fn ($q) => $q->where('organization_id', $orgId)),
            ],
            'contract_number' => [
                'required', 'string', 'max:100',
                Rule::unique('contracts', 'contract_number')->where(fn ($q) => $q->where('organization_id', $orgId)),
            ],
            'title' => ['nullable', 'string', 'max:255'],
            'contract_value' => ['nullable', 'numeric', 'min:0'],
            'currency' => ['nullable', 'string', 'size:3'],
            'start_date' => ['required', 'date'],
            'end_date' => ['required', 'date', 'after_or_equal:start_date'],
            'sla_response_hours' => ['nullable', 'integer', 'min:1'],
            'sla_resolution_hours' => ['nullable', 'integer', 'min:1'],
            'status' => ['nullable', Rule::in(['draft', 'active', 'expiring', 'expired', 'amended'])],
            'notes' => ['nullable', 'string'],
            'asset_ids' => ['nullable', 'array'],
            'asset_ids.*' => [
                'integer',
                Rule::exists('assets', 'id')->where(fn ($q) => $q->where('organization_id', $orgId)),
            ],
        ]);

        $contract = Contract::create([
            ...collect($data)->except('asset_ids')->all(),
            'organization_id' => $orgId,
            'currency' => $data['currency'] ?? 'KES',
            'status' => $data['status'] ?? 'active',
        ]);

        if (! empty($data['asset_ids'])) {
            $contract->assets()->sync($data['asset_ids']);
        }

        return response()->json([
            'message' => 'Contract registered successfully.',
            'contract' => $contract->load(['vendor', 'assets']),
        ], 201);
    }

    public function show(Request $request, Contract $contract): JsonResponse
    {
        $this->authorizeOrg($request, $contract);

        $contract->load(['vendor', 'assets.category', 'assets.location']);

        return response()->json(['contract' => $contract]);
    }

    public function update(Request $request, Contract $contract): JsonResponse
    {
        $this->authorizeOrg($request, $contract);
        $orgId = $contract->organization_id;

        $data = $request->validate([
            'vendor_id' => [
                'sometimes',
                Rule::exists('vendors', 'id')->where(fn ($q) => $q->where('organization_id', $orgId)),
            ],
            'contract_number' => [
                'sometimes', 'string', 'max:100',
                Rule::unique('contracts', 'contract_number')
                    ->ignore($contract->id)
                    ->where(fn ($q) => $q->where('organization_id', $orgId)),
            ],
            'title' => ['nullable', 'string', 'max:255'],
            'contract_value' => ['nullable', 'numeric', 'min:0'],
            'currency' => ['nullable', 'string', 'size:3'],
            'start_date' => ['sometimes', 'date'],
            'end_date' => ['sometimes', 'date'],
            'sla_response_hours' => ['nullable', 'integer', 'min:1'],
            'sla_resolution_hours' => ['nullable', 'integer', 'min:1'],
            'status' => ['nullable', Rule::in(['draft', 'active', 'expiring', 'expired', 'amended'])],
            'notes' => ['nullable', 'string'],
            'asset_ids' => ['nullable', 'array'],
            'asset_ids.*' => [
                'integer',
                Rule::exists('assets', 'id')->where(fn ($q) => $q->where('organization_id', $orgId)),
            ],
        ]);

        $contract->update(collect($data)->except('asset_ids')->all());

        if (array_key_exists('asset_ids', $data)) {
            $contract->assets()->sync($data['asset_ids'] ?? []);
        }

        return response()->json([
            'message' => 'Contract updated successfully.',
            'contract' => $contract->fresh(['vendor', 'assets']),
        ]);
    }

    private function authorizeOrg(Request $request, Contract $contract): void
    {
        $orgId = Tenant::id();

        if ($orgId && $contract->organization_id !== $orgId) {
            abort(404);
        }

        $contract->assertAccessibleToCurrentUser();
    }
}
