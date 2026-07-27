<?php

namespace App\Http\Controllers\Api\Platform;

use App\Http\Controllers\Controller;
use App\Mail\SmtpTestMail;
use App\Services\AuditLogger;
use App\Services\MailExceptionPresenter;
use App\Services\MailSettingsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\Rule;
use Throwable;

class MailSettingsController extends Controller
{
    public function show(MailSettingsService $mail): JsonResponse
    {
        return response()->json([
            'mail' => $mail->getPublicConfig(),
        ]);
    }

    public function update(Request $request, MailSettingsService $mail): JsonResponse
    {
        $data = $request->validate([
            'mailer' => ['required', Rule::in(['smtp', 'log'])],
            'host' => ['required_if:mailer,smtp', 'nullable', 'string', 'max:255'],
            'port' => ['required_if:mailer,smtp', 'nullable', 'integer', 'min:1', 'max:65535'],
            'username' => ['nullable', 'string', 'max:255'],
            'password' => ['nullable', 'string', 'max:255'],
            'clear_password' => ['sometimes', 'boolean'],
            'encryption' => ['nullable', Rule::in(['tls', 'ssl', 'null', ''])],
            'from_address' => ['required', 'email', 'max:150'],
            'from_name' => ['required', 'string', 'max:150'],
        ]);

        if (($data['encryption'] ?? '') === 'null' || ($data['encryption'] ?? '') === '') {
            $data['encryption'] = null;
        }

        $before = $mail->getPublicConfig();
        $config = $mail->save($data);

        app(AuditLogger::class)->log('platform.mail.updated', null, [
            'mailer' => $before['mailer'] ?? null,
            'host' => $before['host'] ?? null,
        ], [
            'mailer' => $config['mailer'] ?? null,
            'host' => $config['host'] ?? null,
            'from_address' => $config['from_address'] ?? null,
        ], $request);

        return response()->json([
            'message' => 'SMTP settings saved.',
            'mail' => $config,
        ]);
    }

    public function test(Request $request, MailSettingsService $mail): JsonResponse
    {
        $data = $request->validate([
            'to' => ['required', 'email', 'max:150'],
        ]);

        $mail->apply();

        try {
            Mail::to($data['to'])->send(new SmtpTestMail(
                sentAt: now()->timezone(config('app.timezone'))->toDayDateTimeString(),
            ));
        } catch (Throwable $e) {
            $presented = MailExceptionPresenter::present($e);

            Log::warning('SMTP test email failed', [
                'to' => $data['to'],
                'code' => $presented['code'],
                'technical' => $presented['technical'],
            ]);

            return response()->json([
                'message' => $presented['message'],
                'errors' => [
                    'to' => [$presented['message']],
                ],
                'mail_error' => $presented,
            ], 422);
        }

        return response()->json([
            'message' => 'Test email sent to '.$data['to'].'.',
        ]);
    }
}
