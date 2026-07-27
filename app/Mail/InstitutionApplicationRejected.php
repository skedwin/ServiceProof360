<?php

namespace App\Mail;

use App\Models\Organization;
use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class InstitutionApplicationRejected extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public Organization $organization,
        public User $applicant,
        public ?string $reason = null
    ) {
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'Update on your ServiceProof360 application',
        );
    }

    public function content(): Content
    {
        return new Content(
            htmlString: view('mail.institution-application-rejected', [
                'organization' => $this->organization,
                'applicant' => $this->applicant,
                'reason' => $this->reason,
            ])->render(),
        );
    }
}
