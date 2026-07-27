<?php

namespace App\Http\Middleware;

use App\Services\AuditLogger;
use App\Services\AuditPresenter;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class LogApiMutations
{
    public function __construct(private readonly AuditLogger $audit) {}

    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        if (! in_array($request->method(), ['POST', 'PUT', 'PATCH', 'DELETE'], true)) {
            return $response;
        }

        if ($response->getStatusCode() >= 400) {
            return $response;
        }

        // Avoid noisy CSRF/cookie and auth polling noise; login is logged in AuthController.
        $path = trim($request->path(), '/');
        if (in_array($path, ['api/login', 'api/logout', 'sanctum/csrf-cookie'], true)) {
            return $response;
        }

        $mapped = AuditPresenter::fromRequest($request);

        $this->audit->log(
            $mapped['action'],
            null,
            null,
            $mapped['context'],
            $request
        );

        return $response;
    }
}
