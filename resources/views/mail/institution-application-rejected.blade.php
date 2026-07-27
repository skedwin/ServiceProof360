@component('mail.layout', [
    'title' => 'Application update',
    'preview' => 'Update on your ServiceProof360 application for '.$organization->name.'.',
    'eyebrow' => 'Application update',
    'heading' => 'Application not approved',
    'organizationName' => $organization->name,
    'note' => 'You can submit a new application later with corrected details if needed.',
])
    <p style="margin:0 0 14px;">Hello {{ $applicant->name }},</p>
    <p style="margin:0 0 14px;">
        Your application to register <strong>{{ $organization->name }}</strong> on ServiceProof360 was not approved.
    </p>
    @if ($reason)
        <p style="margin:0 0 14px;"><strong>Reason:</strong> {{ $reason }}</p>
    @endif
    <p style="margin:0;">If you believe this is a mistake, reply to this email or contact support.</p>
@endcomponent
