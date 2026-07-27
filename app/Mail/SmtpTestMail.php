<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class SmtpTestMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public string $sentAt,
    ) {
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'ServiceProof360 SMTP test',
        );
    }

    public function content(): Content
    {
        return new Content(
            htmlString: view('mail.smtp-test', [
                'sentAt' => $this->sentAt,
            ])->render(),
        );
    }
}
