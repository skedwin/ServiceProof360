<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class SpaController extends Controller
{
    public function __invoke(Request $request): Response|BinaryFileResponse
    {
        $relative = ltrim($request->path(), '/');
        $publicFile = public_path($relative);

        if ($relative !== 'app' && $relative !== 'app/' && is_file($publicFile)) {
            return response()->file($publicFile);
        }

        if (preg_match('/\.(js|css|map|mjs|json|png|jpe?g|gif|svg|webp|ico|woff2?|ttf|eot)$/i', $relative)) {
            abort(404, 'Frontend asset not found. Hard refresh or run: npm run admin:build');
        }

        $index = public_path('spa/index.html');

        abort_unless(file_exists($index), 503, 'Frontend is not built yet. Run: npm run admin:build');

        return response(file_get_contents($index), 200, [
            'Content-Type' => 'text/html; charset=UTF-8',
            'Cache-Control' => 'no-cache, no-store, must-revalidate',
            'Pragma' => 'no-cache',
            'Expires' => '0',
        ]);
    }
}
