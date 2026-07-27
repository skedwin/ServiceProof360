@php
    $minutes = (int) config('auth.passwords.'.config('auth.defaults.passwords').'.expire', 60);
    $greeting = ! empty($userName) ? 'Hello '.$userName.',' : 'Hello,';
@endphp

@component('mail.layout', [
    'title' => 'Reset your password',
    'preview' => 'Reset your ServiceProof360 password. This link expires in '.$minutes.' minutes.',
    'eyebrow' => 'Security',
    'heading' => 'Reset your password',
    'organizationName' => $organizationName ?? null,
    'actionUrl' => $resetUrl,
    'actionLabel' => 'Reset password',
    'note' => 'This link expires in '.$minutes.' minutes and can only be used once.',
])
    <p style="margin:0 0 14px;">{{ $greeting }}</p>
    <p style="margin:0 0 14px;">
        We received a request to reset the password for your ServiceProof360 account.
    </p>
    <p style="margin:0;">
        Click the button below to choose a new password. If you did not request this, you can safely ignore this email.
    </p>
@endcomponent
