<?php

namespace App\Mail;

use App\Models\Organization;
use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class InstitutionApplicationApproved extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public Organization $organization,
        public User $applicant,
        public string $loginUrl
    ) {
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'Your ServiceProof360 institution is approved',
        );
    }

    public function content(): Content
    {
        return new Content(
            htmlString: view('mail.institution-application-approved', [
                'organization' => $this->organization,
                'applicant' => $this->applicant,
                'loginUrl' => $this->loginUrl,
            ])->render(),
        );
    }
}
