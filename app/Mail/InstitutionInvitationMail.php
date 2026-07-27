<?php

namespace App\Mail;

use App\Models\Organization;
use App\Models\OrganizationInvitation;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class InstitutionInvitationMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public OrganizationInvitation $invitation,
        public Organization $organization
    ) {
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'You are invited to '.$this->organization->name.' on ServiceProof360',
        );
    }

    public function content(): Content
    {
        return new Content(
            htmlString: view('mail.institution-invitation', [
                'invitation' => $this->invitation,
                'organization' => $this->organization,
                'acceptUrl' => $this->invitation->acceptUrl(),
            ])->render(),
        );
    }
}
