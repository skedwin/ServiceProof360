<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class PasswordResetMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public string $resetUrl,
        public ?string $userName = null,
        public ?string $organizationName = null,
    ) {
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'Reset your ServiceProof360 password',
        );
    }

    public function content(): Content
    {
        return new Content(
            htmlString: view('mail.password-reset', [
                'resetUrl' => $this->resetUrl,
                'userName' => $this->userName,
                'organizationName' => $this->organizationName,
            ])->render(),
        );
    }
}
