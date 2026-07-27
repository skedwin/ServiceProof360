<?php

namespace App\Services;

use Illuminate\Http\Request;

class AuditPresenter
{
    /**
     * Human-readable action label for the audit trail.
     */
    public static function label(string $action, ?array $context = null): string
    {
        if (isset(self::namedActions()[$action])) {
            return self::namedActions()[$action];
        }

        [$method, $path] = self::parseAction($action);
        if ($method && $path !== null) {
            return self::labelFromRoute($method, $path, $context);
        }

        return self::titleCase(str_replace(['.', ':', '_', '/'], ' ', $action));
    }

    /**
     * Short human-readable details line (not raw JSON / API paths).
     */
    public static function details(string $action, ?array $context = null): string
    {
        $context = $context ?? [];

        if ($action === 'auth.login') {
            return isset($context['email'])
                ? 'Signed in as '.$context['email']
                : 'User signed in';
        }

        if ($action === 'auth.logout') {
            return isset($context['email'])
                ? 'Signed out ('.$context['email'].')'
                : 'User signed out';
        }

        if ($action === 'auth.password_reset') {
            return isset($context['email'])
                ? 'Password reset for '.$context['email']
                : 'Password was reset';
        }

        if (str_starts_with($action, 'platform.')) {
            foreach (['name', 'code', 'email', 'reason'] as $field) {
                if (! empty($context[$field]) && is_scalar($context[$field])) {
                    return self::titleCase(str_replace('_', ' ', $field)).': '.$context[$field];
                }
            }
        }

        [$method, $path] = self::parseAction($action);
        $parts = [];

        if ($path) {
            $resource = self::resourcePhrase($path);
            if ($resource) {
                $parts[] = $resource;
            }

            if (preg_match('#/(\d+)(?:/|$)#', $path, $m)) {
                $parts[] = 'Record #'.$m[1];
            }
        }

        $keys = $context['payload_keys'] ?? null;
        if (is_array($keys) && $keys !== []) {
            $friendly = collect($keys)
                ->reject(fn ($k) => in_array($k, ['_method', '_token'], true))
                ->take(6)
                ->map(fn ($k) => self::titleCase(str_replace('_', ' ', (string) $k)))
                ->implode(', ');
            if ($friendly !== '') {
                $parts[] = 'Changed: '.$friendly;
            }
        }

        foreach (['invoice_number', 'ticket_number', 'job_number', 'contract_number', 'asset_tag', 'title', 'name', 'status'] as $field) {
            if (! empty($context[$field]) && is_scalar($context[$field])) {
                $parts[] = self::titleCase(str_replace('_', ' ', $field)).': '.$context[$field];
            }
        }

        if ($parts === [] && isset($context['message']) && is_string($context['message'])) {
            return $context['message'];
        }

        return $parts !== [] ? implode(' · ', array_unique($parts)) : '—';
    }

    /**
     * Build a sensible action key + context when logging an API mutation.
     *
     * @return array{action: string, context: array<string, mixed>}
     */
    public static function fromRequest(Request $request): array
    {
        $method = strtoupper($request->method());
        $path = trim($request->path(), '/');
        $relative = preg_replace('#^api/#', '', $path) ?? $path;

        $actionKey = self::actionKeyFromRoute($method, $relative);
        $keys = array_values(array_filter(
            array_keys($request->except([
                'password',
                'password_confirmation',
                'signature_data',
                'photo',
                'logo',
                '_method',
                '_token',
            ])),
            fn ($k) => ! str_starts_with((string) $k, 'file')
        ));

        $context = [
            'payload_keys' => $keys,
        ];

        foreach (['title', 'status', 'invoice_number', 'contract_number', 'asset_tag', 'name', 'email'] as $field) {
            if ($request->filled($field)) {
                $context[$field] = $request->input($field);
            }
        }

        return [
            'action' => $actionKey ?: strtolower($method).':'.$path,
            'context' => $context,
        ];
    }

    /**
     * @return array{0: ?string, 1: ?string}
     */
    private static function parseAction(string $action): array
    {
        if (preg_match('/^(get|post|put|patch|delete):(.+)$/i', $action, $m)) {
            return [strtoupper($m[1]), trim($m[2], '/')];
        }

        return [null, null];
    }

    private static function labelFromRoute(string $method, string $path, ?array $context): string
    {
        $relative = preg_replace('#^api/#', '', $path) ?? $path;
        $mapped = self::actionKeyFromRoute($method, $relative);
        if ($mapped && isset(self::namedActions()[$mapped])) {
            return self::namedActions()[$mapped];
        }

        $verb = match ($method) {
            'POST' => 'Created',
            'PUT', 'PATCH' => 'Updated',
            'DELETE' => 'Deleted',
            default => 'Performed',
        };

        $resource = self::resourcePhrase($relative) ?: 'record';

        return $verb.' '.$resource;
    }

    private static function actionKeyFromRoute(string $method, string $relative): ?string
    {
        $relative = trim($relative, '/');
        $m = strtoupper($method);

        $rules = [
            ['POST', '#^tickets$#', 'ticket.created'],
            ['PUT', '#^tickets/\d+$#', 'ticket.updated'],
            ['POST', '#^job-cards$#', 'job_card.created'],
            ['PUT', '#^job-cards/\d+$#', 'job_card.updated'],
            ['POST', '#^job-cards/\d+/assign$#', 'job_card.assigned'],
            ['POST', '#^job-cards/\d+/approve$#', 'job_card.approved'],
            ['POST', '#^job-cards/\d+/evidence$#', 'job_card.evidence_uploaded'],
            ['DELETE', '#^job-cards/\d+/evidence/\d+$#', 'job_card.evidence_removed'],
            ['POST', '#^invoices$#', 'invoice.created'],
            ['POST', '#^invoices/\d+/submit$#', 'invoice.submitted'],
            ['POST', '#^invoices/\d+/validate$#', 'invoice.validated'],
            ['POST', '#^invoices/\d+/approve-payment$#', 'invoice.payment_approved'],
            ['POST', '#^invoices/\d+/dispute$#', 'invoice.disputed'],
            ['POST', '#^schedules$#', 'schedule.created'],
            ['POST', '#^schedules/year-plan$#', 'schedule.year_plan_created'],
            ['PUT', '#^schedules/\d+$#', 'schedule.updated'],
            ['DELETE', '#^schedules/\d+$#', 'schedule.deleted'],
            ['POST', '#^schedules/\d+/generate$#', 'schedule.generated'],
            ['POST', '#^schedules/generate-due$#', 'schedule.generated_due'],
            ['POST', '#^contracts$#', 'contract.created'],
            ['PUT', '#^contracts/\d+$#', 'contract.updated'],
            ['POST', '#^assets$#', 'asset.created'],
            ['PUT', '#^assets/\d+$#', 'asset.updated'],
            ['POST', '#^vendors$#', 'vendor.created'],
            ['PUT', '#^vendors/\d+$#', 'vendor.updated'],
            ['POST', '#^users$#', 'user.created'],
            ['PUT', '#^users/\d+$#', 'user.updated'],
            ['POST', '#^departments$#', 'department.created'],
            ['PUT', '#^departments/\d+$#', 'department.updated'],
            ['POST', '#^locations$#', 'location.created'],
            ['PUT', '#^locations/\d+$#', 'location.updated'],
            ['PUT', '#^settings$#', 'settings.updated'],
            ['POST', '#^settings$#', 'settings.updated'],
            ['POST', '#^verify#', 'asset.verified'],
        ];

        foreach ($rules as [$ruleMethod, $pattern, $key]) {
            if ($m === $ruleMethod && preg_match($pattern, $relative)) {
                return $key;
            }
        }

        return null;
    }

    private static function resourcePhrase(string $path): ?string
    {
        $relative = preg_replace('#^api/#', '', trim($path, '/')) ?? $path;
        $segment = explode('/', $relative)[0] ?? '';

        return match ($segment) {
            'tickets' => 'service ticket',
            'job-cards' => 'job card',
            'invoices' => 'invoice',
            'schedules' => 'maintenance schedule',
            'contracts' => 'contract',
            'assets' => 'asset',
            'vendors' => 'vendor',
            'users' => 'user',
            'departments' => 'department',
            'locations' => 'location',
            'settings' => 'organization settings',
            'verify' => 'asset verification',
            default => $segment !== '' ? str_replace('-', ' ', $segment) : null,
        };
    }

    /**
     * @return array<string, string>
     */
    private static function namedActions(): array
    {
        return [
            'auth.login' => 'User signed in',
            'auth.logout' => 'User signed out',
            'auth.password_reset' => 'Password reset',
            'platform.institution.created' => 'Created an institution',
            'platform.institution.approved' => 'Approved an institution',
            'platform.institution.rejected' => 'Rejected an institution',
            'platform.institution.locked' => 'Locked an institution',
            'platform.institution.unlocked' => 'Unlocked an institution',
            'platform.institution.entered' => 'Entered an institution',
            'platform.institution.exited' => 'Exited an institution',
            'platform.mail.updated' => 'Updated platform mail settings',
            'ticket.created' => 'Created a service ticket',
            'ticket.updated' => 'Updated a service ticket',
            'job_card.created' => 'Created a job card',
            'job_card.updated' => 'Updated a job card',
            'job_card.assigned' => 'Assigned a job card',
            'job_card.approved' => 'Approved a job card',
            'job_card.evidence_uploaded' => 'Uploaded job card evidence',
            'job_card.evidence_removed' => 'Removed job card evidence',
            'invoice.created' => 'Created an invoice',
            'invoice.submitted' => 'Submitted invoice for validation',
            'invoice.validated' => 'Validated an invoice',
            'invoice.payment_approved' => 'Approved invoice payment',
            'invoice.disputed' => 'Disputed an invoice',
            'schedule.created' => 'Created a maintenance schedule',
            'schedule.year_plan_created' => 'Created a preventive year plan',
            'schedule.updated' => 'Updated a maintenance schedule',
            'schedule.deleted' => 'Deleted a maintenance schedule',
            'schedule.generated' => 'Generated preventive tickets',
            'schedule.generated_due' => 'Generated due preventive tickets',
            'contract.created' => 'Created a contract',
            'contract.updated' => 'Updated a contract',
            'asset.created' => 'Registered an asset',
            'asset.updated' => 'Updated an asset',
            'asset.verified' => 'Verified an asset',
            'vendor.created' => 'Created a vendor',
            'vendor.updated' => 'Updated a vendor',
            'user.created' => 'Created a user',
            'user.updated' => 'Updated a user',
            'department.created' => 'Created a department',
            'department.updated' => 'Updated a department',
            'location.created' => 'Created a location',
            'location.updated' => 'Updated a location',
            'settings.updated' => 'Updated organization settings',
        ];
    }

    private static function titleCase(string $value): string
    {
        return ucwords(strtolower(trim(preg_replace('/\s+/', ' ', $value) ?? $value)));
    }
}
