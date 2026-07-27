<?php

namespace App\Http\Controllers\Api;

use App\Support\Tenant;
use App\Http\Controllers\Controller;
use App\Models\Asset;
use App\Services\QrCodeService;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class AssetQrController extends Controller
{
    public function __invoke(Request $request, Asset $asset, QrCodeService $qr): Response
    {
        $orgId = Tenant::id();
        if ($orgId && $asset->organization_id !== $orgId) {
            abort(404);
        }

        $svg = $qr->svg($asset->qr_token, 400);

        return response($svg, 200, [
            'Content-Type' => 'image/svg+xml',
            'Content-Disposition' => 'attachment; filename="'.$asset->asset_tag.'-qr.svg"',
        ]);
    }
}
