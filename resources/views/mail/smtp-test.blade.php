@component('mail.layout', [
    'title' => 'SMTP test',
    'preview' => 'ServiceProof360 SMTP test successful.',
    'eyebrow' => 'Platform',
    'heading' => 'SMTP test successful',
    'note' => 'Sent at '.$sentAt.'.',
])
    <p style="margin:0 0 14px;">Hello,</p>
    <p style="margin:0 0 14px;">
        This is a test message from the ServiceProof360 platform mail settings.
    </p>
    <p style="margin:0;">If you received this email, outbound SMTP is configured correctly.</p>
@endcomponent
