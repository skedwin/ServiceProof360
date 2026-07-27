<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\AuditLogger;
use App\Services\MailExceptionPresenter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Password;
use Illuminate\Validation\ValidationException;
use Throwable;

class PasswordResetController extends Controller
{
    public function forgot(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
        ]);

        $user = User::query()->where('email', $data['email'])->first();

        // Always look successful to avoid account enumeration.
        if (! $user || ! $user->is_active) {
            return response()->json([
                'message' => 'If that email is registered and active, a reset link has been sent.',
            ]);
        }

        if ($user->organization && ! $user->organization->isApproved()) {
            return response()->json([
                'message' => 'If that email is registered and active, a reset link has been sent.',
            ]);
        }

        try {
            $status = Password::broker()->sendResetLink(['email' => $data['email']]);
        } catch (Throwable $e) {
            $presented = MailExceptionPresenter::present($e);
            Log::warning('Password reset email failed', [
                'email' => $data['email'],
                'code' => $presented['code'],
                'technical' => $presented['technical'],
            ]);

            throw ValidationException::withMessages([
                'email' => [
                    'We could not send the reset email right now. Please try again later or contact your administrator.',
                ],
            ]);
        }

        if ($status !== Password::RESET_LINK_SENT) {
            throw ValidationException::withMessages([
                'email' => [__($status)],
            ]);
        }

        return response()->json([
            'message' => 'If that email is registered and active, a reset link has been sent.',
        ]);
    }

    public function reset(Request $request): JsonResponse
    {
        $data = $request->validate([
            'token' => ['required', 'string'],
            'email' => ['required', 'email'],
            'password' => ['required', 'confirmed', 'min:8'],
            'password_confirmation' => ['required', 'string'],
        ]);

        $status = Password::broker()->reset(
            [
                'email' => $data['email'],
                'password' => $data['password'],
                'password_confirmation' => $data['password_confirmation'],
                'token' => $data['token'],
            ],
            function (User $user, string $password) use ($request) {
                // Cast "hashed" on User will hash once — do not Hash::make here.
                $user->forceFill([
                    'password' => $password,
                ])->save();

                app(AuditLogger::class)->log('auth.password_reset', $user, null, [
                    'email' => $user->email,
                ], $request);
            }
        );

        if ($status === Password::PASSWORD_RESET) {
            return response()->json([
                'message' => 'Password updated. You can sign in with your new password.',
            ]);
        }

        $message = match ($status) {
            Password::INVALID_TOKEN => 'This reset link is invalid or has already been used. Request a new one.',
            Password::RESET_THROTTLED => 'Please wait a moment before trying again.',
            default => __($status),
        };

        throw ValidationException::withMessages([
            'email' => [$message],
            'token' => [$message],
        ]);
    }
}
