<?php

namespace App\Mail;

use App\Models\SystemSetting;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class OtpMail extends Mailable
{
    use Queueable, SerializesModels;

    public string $subjectStr;
    public string $bodyHtml;

    public function __construct(
        public string $otp,
        public string $appName,
        public string $expiryMinutes = '5',
    ) {
        $subjectTemplate = SystemSetting::getVal('email_subject_otp', 'Kode OTP Pendaftaran {app_name} — {otp_code}');
        $bodyTemplate = SystemSetting::getVal('email_template_otp', "Halo! Anda baru saja mendaftar di <strong>{app_name}</strong>. Gunakan kode OTP di bawah ini untuk memverifikasi akun Anda.");

        $placeholders = [
            'app_name' => $appName,
            'otp_code' => $otp,
            'expiry_minutes' => $expiryMinutes,
        ];

        $this->subjectStr = SystemSetting::parseTemplate($subjectTemplate, $placeholders);
        $this->bodyHtml = SystemSetting::parseTemplate($bodyTemplate, $placeholders);
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: $this->subjectStr,
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.custom_layout',
            with: [
                'body' => $this->bodyHtml,
                'appName' => $this->appName,
                'headerBg' => 'linear-gradient(135deg, #00c6a2 0%, #0096ff 100%)',
                'title' => 'Verifikasi Pendaftaran Akun',
            ]
        );
    }
}
