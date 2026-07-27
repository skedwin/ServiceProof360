@component('mail.layout', [
    'title' => 'Invitation to '.$organization->name,
    'preview' => 'You are invited to join '.$organization->name.' on ServiceProof360.',
    'eyebrow' => 'Invitation',
    'heading' => 'Join '.$organization->name,
    'organizationName' => $organization->name,
    'actionUrl' => $acceptUrl,
    'actionLabel' => 'Accept invitation',
    'note' => $invitation->expires_at
        ? 'This invitation expires on '.$invitation->expires_at->timezone(config('app.timezone'))->toDayDateTimeString().'.'
        : null,
])
    <p style="margin:0 0 14px;">Hello {{ $invitation->name }},</p>
    <p style="margin:0 0 14px;">
        You have been invited to join <strong>{{ $organization->name }}</strong> on ServiceProof360
        as <strong>{{ $invitation->role }}</strong>.
    </p>
    <p style="margin:0;">Accept the invitation below to create your password and get started.</p>
@endcomponent
