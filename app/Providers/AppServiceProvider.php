<?php

namespace App\Providers;

use App\Mail\PasswordResetMail;
use App\Models\Organization;
use App\Services\MailSettingsService;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Laravel\Cashier\Cashier;
use Laravel\Cashier\Events\WebhookReceived;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        Cashier::useCustomerModel(Organization::class);

        ResetPassword::createUrlUsing(function (object $notifiable, string $token) {
            return url('/app/auth/reset-password?token='.$token.'&email='.urlencode($notifiable->getEmailForPasswordReset()));
        });

        ResetPassword::toMailUsing(function (object $notifiable, string $token) {
            $url = url('/app/auth/reset-password?token='.$token.'&email='.urlencode($notifiable->getEmailForPasswordReset()));

            return (new PasswordResetMail(
                resetUrl: $url,
                userName: $notifiable->name ?? null,
                organizationName: $notifiable->organization?->name,
            ))->to($notifiable->getEmailForPasswordReset());
        });

        Event::listen(
            WebhookReceived::class,
            \App\Listeners\SyncOrganizationFromStripeWebhook::class
        );

        try {
            app(MailSettingsService::class)->apply();
        } catch (\Throwable) {
            // DB may not be ready during early artisan commands.
        }

        RateLimiter::for('login', function (Request $request) {
            return Limit::perMinute(10)->by($request->ip());
        });

        RateLimiter::for('api', function (Request $request) {
            return Limit::perMinute(120)->by(optional($request->user())->id ?: $request->ip());
        });
    }
}
