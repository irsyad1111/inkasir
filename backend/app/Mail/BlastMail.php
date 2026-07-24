<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;
use App\Models\SystemSetting;

class BlastMail extends Mailable
{
    use Queueable, SerializesModels;

    public string $subjectStr;
    public string $titleStr;
    public string $bodyHtml;
    public string $appName;

    /**
     * Create a new message instance.
     */
    public function __construct(string $subject, string $title, string $body)
    {
        $this->subjectStr = $subject;
        $this->titleStr   = $title;
        if (!str_contains($body, '<p>') && !str_contains($body, '<br>') && !str_contains($body, '<div>')) {
            $this->bodyHtml = nl2br($body);
        } else {
            $this->bodyHtml = $body;
        }
        $this->appName    = SystemSetting::getVal('app_name') ?? env('APP_NAME', 'InKasir');
    }

    /**
     * Get the message envelope.
     */
    public function envelope(): Envelope
    {
        return new Envelope(
            subject: $this->subjectStr,
        );
    }

    /**
     * Get the message content definition.
     */
    public function content(): Content
    {
        return new Content(
            view: 'emails.custom_layout',
            with: [
                'body'     => $this->bodyHtml,
                'appName'  => $this->appName,
                'title'    => $this->titleStr ?: $this->subjectStr,
                'headerBg' => 'linear-gradient(135deg, #FF4D4F 0%, #FF8587 100%)',
            ]
        );
    }
}
