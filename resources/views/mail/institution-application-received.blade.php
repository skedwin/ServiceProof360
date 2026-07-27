@component('mail.layout', [
    'title' => 'Application received',
    'preview' => 'We received your ServiceProof360 application for '.$organization->name.'.',
    'eyebrow' => 'Onboarding',
    'heading' => 'Application received',
    'organizationName' => $organization->name,
    'note' => 'No action is required right now. Keep an eye on this inbox for updates.',
])
    <p style="margin:0 0 14px;">Hello {{ $applicant->name }},</p>
    <p style="margin:0 0 14px;">
        We received your application to register <strong>{{ $organization->name }}</strong>
        <span style="color:#64748b;">({{ $organization->code }})</span> on ServiceProof360.
    </p>
    <p style="margin:0 0 14px;">
        A platform administrator will review it shortly. You will get another email when it is approved
        or if more information is needed.
    </p>
    <p style="margin:0;">You will not be able to sign in until the application is approved.</p>
@endcomponent
