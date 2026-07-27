<?php

namespace App\Http\Controllers\Api\Platform;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Services\AuditPresenter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AuditLogController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $paginator = AuditLog::query()
            ->withoutGlobalScope('organization')
            ->with([
                'user:id,name,email',
                'organization:id,name,code',
            ])
            ->when($request->filled('organization_id'), fn ($q) => $q->where('organization_id', $request->integer('organization_id')))
            ->when($request->filled('action'), function ($q) use ($request) {
                $term = '%'.$request->string('action').'%';
                $q->where(function ($inner) use ($term) {
                    $inner->where('action', 'like', $term)
                        ->orWhere('new_values', 'like', $term);
                });
            })
            ->when($request->filled('user_id'), fn ($q) => $q->where('user_id', $request->integer('user_id')))
            ->when($request->filled('from'), fn ($q) => $q->whereDate('created_at', '>=', $request->date('from')))
            ->when($request->filled('to'), fn ($q) => $q->whereDate('created_at', '<=', $request->date('to')))
            ->latest()
            ->paginate((int) $request->integer('per_page', 30));

        $paginator->getCollection()->transform(function (AuditLog $log) {
            $context = is_array($log->new_values) ? $log->new_values : [];

            return [
                'id' => $log->id,
                'action' => $log->action,
                'action_label' => AuditPresenter::label($log->action, $context),
                'details' => AuditPresenter::details($log->action, $context),
                'ip_address' => $log->ip_address,
                'created_at' => $log->created_at?->timezone(config('app.timezone'))->toIso8601String(),
                'user' => $log->user ? [
                    'id' => $log->user->id,
                    'name' => $log->user->name,
                    'email' => $log->user->email,
                ] : null,
                'organization' => $log->organization ? [
                    'id' => $log->organization->id,
                    'name' => $log->organization->name,
                    'code' => $log->organization->code,
                ] : null,
            ];
        });

        return response()->json($paginator);
    }
}
