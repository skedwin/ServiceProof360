<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Organization;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class BrandingController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $product = config('app.name', 'ServiceProof360');
        $code = strtoupper(trim((string) $request->query('org', '')));

        if ($code === '') {
            return response()->json([
                'name' => $product,
                'product_name' => $product,
                'code' => null,
                'logo_url' => null,
            ]);
        }

        $org = Organization::query()
            ->where('code', $code)
            ->where('is_active', true)
            ->first();

        if (! $org) {
            return response()->json([
                'name' => $product,
                'product_name' => $product,
                'code' => $code,
                'logo_url' => null,
                'found' => false,
            ]);
        }

        return response()->json([
            'name' => $org->name,
            'product_name' => $product,
            'code' => $org->code,
            'logo_url' => $org->logo_path ? asset('storage/'.$org->logo_path) : null,
            'found' => true,
        ]);
    }
}
