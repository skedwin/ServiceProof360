<?php

namespace App\Http\Controllers\Api;

use App\Support\Tenant;
use App\Http\Controllers\Controller;
use App\Models\Organization;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class SettingsController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $org = Organization::query()->find(Tenant::id());

        return response()->json([
            'organization' => $org ? [
                ...$org->toArray(),
                'logo_url' => $org->logo_path ? asset('storage/'.$org->logo_path) : null,
            ] : null,
            'app' => [
                'name' => config('app.name'),
                'url' => config('app.url'),
            ],
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $org = Organization::query()->findOrFail(Tenant::id());

        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
            'email' => ['nullable', 'email', 'max:150'],
            'phone' => ['nullable', 'string', 'max:50'],
            'address' => ['nullable', 'string', 'max:255'],
            'city' => ['nullable', 'string', 'max:100'],
            'country' => ['nullable', 'string', 'max:100'],
            'planning_year_type' => ['sometimes', 'in:fiscal,calendar'],
            'logo' => ['nullable', 'image', 'max:2048'],
        ]);

        if ($request->hasFile('logo')) {
            if ($org->logo_path) {
                Storage::disk('public')->delete($org->logo_path);
            }
            $data['logo_path'] = $request->file('logo')->store('branding', 'public');
        }

        unset($data['logo']);
        $org->update($data);

        $fresh = $org->fresh();

        return response()->json([
            'message' => 'Organization settings updated.',
            'organization' => [
                ...$fresh->toArray(),
                'logo_url' => $fresh->logo_path ? asset('storage/'.$fresh->logo_path) : null,
            ],
        ]);
    }
}
