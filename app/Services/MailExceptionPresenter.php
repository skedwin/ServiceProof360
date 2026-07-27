<?php

namespace App\Services;

use Throwable;

class MailExceptionPresenter
{
    /**
     * Human-friendly SMTP / mail transport error for admins and operators.
     *
     * @return array{code: string, message: string, hint: string, technical: string}
     */
    public static function present(Throwable $e): array
    {
        $technical = self::flatten($e);
        $lower = strtolower($technical);
        $host = self::extractHost($technical);

        if (self::matches($lower, [
            'getaddrinfo',
            'no such host',
            'name or service not known',
            'nodename nor servname',
            'temporary failure in name resolution',
            'could not resolve host',
            'php_network_getaddresses',
        ])) {
            return [
                'code' => 'dns',
                'message' => $host
                    ? "Could not resolve SMTP host \"{$host}\". DNS lookup failed from this server."
                    : 'Could not resolve the SMTP host. DNS lookup failed from this server.',
                'hint' => 'Check the hostname spelling, that this machine has working internet/DNS, and that outbound SMTP is not blocked by firewall or offline network mode.',
                'technical' => $technical,
            ];
        }

        if (self::matches($lower, [
            'connection timed out',
            'timed out',
            'operation timed out',
        ])) {
            return [
                'code' => 'timeout',
                'message' => $host
                    ? "Timed out connecting to SMTP host \"{$host}\"."
                    : 'Timed out connecting to the SMTP server.',
                'hint' => 'Confirm host/port (587 TLS or 465 SSL), allow outbound SMTP through the firewall, or try another network.',
                'technical' => $technical,
            ];
        }

        if (self::matches($lower, [
            'connection refused',
            'actively refused',
            'failed to connect',
        ])) {
            return [
                'code' => 'refused',
                'message' => $host
                    ? "Connection refused by SMTP host \"{$host}\"."
                    : 'The SMTP server refused the connection.',
                'hint' => 'Verify the port and encryption match the provider (Gmail: 587 + TLS, or 465 + SSL).',
                'technical' => $technical,
            ];
        }

        if (self::matches($lower, [
            'ssl',
            'tls',
            'certificate',
            'handshake',
            'stream_socket_enable_crypto',
        ])) {
            return [
                'code' => 'tls',
                'message' => 'TLS/SSL negotiation with the SMTP server failed.',
                'hint' => 'Use TLS on port 587 or SSL on port 465. Avoid “None” unless your provider requires it.',
                'technical' => $technical,
            ];
        }

        if (self::matches($lower, [
            'authentication failed',
            'authenticator',
            'invalid login',
            '535',
            '534',
            'username and password not accepted',
            'application-specific password',
            'expected response code',
        ])) {
            return [
                'code' => 'auth',
                'message' => 'SMTP authentication failed.',
                'hint' => 'For Gmail, use an App Password (not your normal password) with 2-Step Verification enabled. Recheck username and password.',
                'technical' => $technical,
            ];
        }

        if (self::matches($lower, [
            'could not be established',
            'stream_socket_client',
            'unable to connect',
        ])) {
            return [
                'code' => 'connection',
                'message' => $host
                    ? "Could not connect to SMTP host \"{$host}\"."
                    : 'Could not connect to the SMTP server.',
                'hint' => 'Check host, port, encryption, and that this server can reach the internet on that port.',
                'technical' => $technical,
            ];
        }

        return [
            'code' => 'unknown',
            'message' => 'Failed to send email via SMTP.',
            'hint' => 'Review host, port, encryption, and credentials, then try again.',
            'technical' => $technical,
        ];
    }

    public static function message(Throwable $e): string
    {
        $presented = self::present($e);

        return $presented['message'].' '.$presented['hint'];
    }

    private static function flatten(Throwable $e): string
    {
        $parts = [$e->getMessage()];
        $previous = $e->getPrevious();
        $guard = 0;
        while ($previous && $guard < 5) {
            $parts[] = $previous->getMessage();
            $previous = $previous->getPrevious();
            $guard++;
        }

        return implode(' | ', array_filter($parts));
    }

    private static function extractHost(string $technical): ?string
    {
        if (preg_match('/host\s+"([^"]+)"/i', $technical, $m)) {
            return self::stripPort($m[1]);
        }
        if (preg_match('/for\s+([a-z0-9.-]+\.[a-z]{2,})/i', $technical, $m)) {
            return self::stripPort($m[1]);
        }

        return null;
    }

    private static function stripPort(string $host): string
    {
        return preg_replace('/:\d+$/', '', $host) ?: $host;
    }

    /**
     * @param  list<string>  $needles
     */
    private static function matches(string $haystack, array $needles): bool
    {
        foreach ($needles as $needle) {
            if (str_contains($haystack, $needle)) {
                return true;
            }
        }

        return false;
    }
}
