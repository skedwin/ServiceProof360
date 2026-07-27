<?php

namespace App\Services;

use App\Models\PlatformSetting;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Mail;
use Throwable;

class MailSettingsService
{
    public const KEYS = [
        'mail.mailer',
        'mail.host',
        'mail.port',
        'mail.username',
        'mail.password',
        'mail.encryption',
        'mail.from_address',
        'mail.from_name',
    ];

    public function getPublicConfig(): array
    {
        $stored = PlatformSetting::many(self::KEYS);
        $hasPassword = filled($stored['mail.password'] ?? null);

        return [
            'mailer' => $stored['mail.mailer'] ?? config('mail.default', 'log'),
            'host' => $stored['mail.host'] ?? config('mail.mailers.smtp.host'),
            'port' => (int) ($stored['mail.port'] ?? config('mail.mailers.smtp.port', 587)),
            'username' => $stored['mail.username'] ?? config('mail.mailers.smtp.username'),
            'password_set' => $hasPassword,
            'encryption' => $this->uiEncryption(
                $stored['mail.encryption'] ?? config('mail.mailers.smtp.scheme')
            ),
            'from_address' => $stored['mail.from_address'] ?? config('mail.from.address'),
            'from_name' => $stored['mail.from_name'] ?? config('mail.from.name'),
            'source' => $this->hasDatabaseOverrides() ? 'database' : 'env',
        ];
    }

    public function hasDatabaseOverrides(): bool
    {
        return PlatformSetting::query()
            ->whereIn('key', self::KEYS)
            ->whereNotNull('value')
            ->where('value', '!=', '')
            ->exists();
    }

    public function save(array $data): array
    {
        PlatformSetting::putValue('mail.mailer', $data['mailer'] ?? 'smtp');
        PlatformSetting::putValue('mail.host', $data['host'] ?? null);
        PlatformSetting::putValue('mail.port', (string) ($data['port'] ?? 587));
        PlatformSetting::putValue('mail.username', $data['username'] ?? null);
        PlatformSetting::putValue('mail.encryption', $data['encryption'] ?? 'tls');
        PlatformSetting::putValue('mail.from_address', $data['from_address'] ?? null);
        PlatformSetting::putValue('mail.from_name', $data['from_name'] ?? null);

        if (array_key_exists('password', $data) && filled($data['password'])) {
            PlatformSetting::putValue('mail.password', Crypt::encryptString($data['password']));
        }

        if (! empty($data['clear_password'])) {
            PlatformSetting::putValue('mail.password', null);
        }

        $this->apply();

        return $this->getPublicConfig();
    }

    public function apply(): void
    {
        $stored = PlatformSetting::many(self::KEYS);

        if (! array_filter($stored, fn ($v) => filled($v))) {
            return;
        }

        $mailer = $stored['mail.mailer'] ?? 'smtp';
        Config::set('mail.default', $mailer);

        if (filled($stored['mail.from_address'] ?? null)) {
            Config::set('mail.from.address', $stored['mail.from_address']);
        }
        if (filled($stored['mail.from_name'] ?? null)) {
            Config::set('mail.from.name', $stored['mail.from_name']);
        }

        if ($mailer !== 'smtp') {
            return;
        }

        $port = (int) ($stored['mail.port'] ?? 587);
        // Symfony/Laravel SMTP schemes are only "smtp" (STARTTLS on 587) or "smtps" (implicit TLS on 465).
        $scheme = $this->transportScheme($stored['mail.encryption'] ?? null, $port);

        Config::set('mail.mailers.smtp.transport', 'smtp');
        Config::set('mail.mailers.smtp.host', $stored['mail.host'] ?? '127.0.0.1');
        Config::set('mail.mailers.smtp.port', $port);
        Config::set('mail.mailers.smtp.username', $stored['mail.username'] ?? null);
        Config::set('mail.mailers.smtp.scheme', $scheme);

        $password = null;
        if (filled($stored['mail.password'] ?? null)) {
            try {
                $password = Crypt::decryptString($stored['mail.password']);
            } catch (Throwable) {
                $password = null;
            }
        }
        Config::set('mail.mailers.smtp.password', $password);

        // Drop any cached mailer so the next send uses the new scheme/host.
        try {
            Mail::purge('smtp');
            app()->forgetInstance('mail.manager');
        } catch (Throwable) {
            //
        }
    }

    /**
     * Map UI encryption labels to Symfony EsmtpTransport schemes.
     */
    private function transportScheme(?string $encryption, int $port): string
    {
        $value = strtolower(trim((string) $encryption));

        return match (true) {
            in_array($value, ['ssl', 'smtps'], true) => 'smtps',
            in_array($value, ['tls', 'starttls', 'smtp'], true) => 'smtp',
            $port === 465 => 'smtps',
            default => 'smtp',
        };
    }

    private function uiEncryption(?string $stored): string
    {
        $value = strtolower(trim((string) $stored));

        return match (true) {
            in_array($value, ['ssl', 'smtps'], true) => 'ssl',
            in_array($value, ['', 'null', 'none'], true) => 'none',
            default => 'tls',
        };
    }
}
