@component('mail.layout', [
    'title' => 'Institution approved',
    'preview' => $organization->name.' is approved on ServiceProof360.',
    'eyebrow' => 'Approved',
    'heading' => 'Your institution is ready',
    'organizationName' => $organization->name,
    'actionUrl' => $loginUrl,
    'actionLabel' => 'Sign in to ServiceProof360',
    'note' => 'Need help getting started? Reply to this email and our team will assist.',
])
    <p style="margin:0 0 14px;">Hello {{ $applicant->name }},</p>
    <p style="margin:0 0 14px;">
        Good news — <strong>{{ $organization->name }}</strong> has been approved on ServiceProof360.
    </p>
    <p style="margin:0;">
        Sign in with the email and password you used during registration to finish setup.
    </p>
@endcomponent
