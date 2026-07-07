<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class QrisWithdrawalRejectedMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public string $storeName,
        public float $amount,
        public string $reason,
        public string $appName
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "⚠️ [PENARIKAN SALDO DITOLAK] Pengajuan Pencairan Dana Toko {$this->storeName} Ditolak!",
        );
    }

    public function content(): Content
    {
        $formattedAmount = "Rp " . number_format($this->amount, 0, ',', '.');
        $bodyHtml = "<p>Halo pengelola toko <strong>{$this->storeName}</strong>,</p>";
        $bodyHtml .= "<p>Pengajuan penarikan saldo QRIS Terpusat Anda sebesar <strong>{$formattedAmount}</strong> telah <strong>DITOLAK</strong> oleh Super Admin.</p>";
        $bodyHtml .= "<div style=\"background: #fff5f5; padding: 16px; border-radius: 8px; border: 1px solid #fed7d7; margin: 16px 0; color: #c53030;\">";
        $bodyHtml .= "<strong>Alasan Penolakan:</strong><br>";
        $bodyHtml .= "\" {$this->reason} \"";
        $bodyHtml .= "</div>";
        $bodyHtml .= "<p>Saldo nominal penarikan tersebut telah otomatis dikembalikan (refund) secara utuh ke dalam Saldo QRIS Toko Anda. Harap periksa kembali nomor rekening tujuan Anda dan ajukan kembali.</p>";
        $bodyHtml .= "<br><p>Salam hangat,<br><strong>Tim {$this->appName}</strong></p>";

        return new Content(
            view: 'emails.custom_layout',
            with: [
                'title' => 'Penarikan Saldo QRIS Ditolak',
                'appName' => $this->appName,
                'headerBg' => 'linear-gradient(135deg, #EF4444 0%, #DC2626 100%)', // Red gradient
                'body' => $bodyHtml,
            ]
        );
    }
}
