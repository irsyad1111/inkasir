<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class QrisRejectedMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public string $ownerName,
        public string $storeName,
        public string $rejectionReason,
        public string $appName
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "❌ [AKTIVASI QRIS DITOLAK] Hasil Verifikasi QRIS Toko {$this->storeName}",
        );
    }

    public function content(): Content
    {
        $bodyHtml = "<p>Halo <strong>{$this->ownerName}</strong>,</p>";
        $bodyHtml .= "<p>Terima kasih atas partisipasi Anda dalam mengajukan layanan QRIS Terpusat.</p>";
        $bodyHtml .= "<p>Sayang sekali, permohonan verifikasi identitas untuk toko <strong>{$this->storeName}</strong> ditolak karena alasan berikut:</p>";
        $bodyHtml .= "<div style='background: #fff5f5; border: 1px solid #feb2b2; padding: 16px; border-radius: 8px; color: #c53030; font-weight: 700; margin: 16px 0;'>\"{$this->rejectionReason}\"</div>";
        $bodyHtml .= "<p>Silakan periksa kembali berkas dokumen Anda (foto E-KTP asli dan bukti lokasi toko fisik harus jelas dan tidak buram) dan kirim ulang formulir pendaftaran melalui panel toko Anda (menu Pengaturan &gt; Aktivasi QRIS InKasir).</p>";
        $bodyHtml .= "<br><p>Salam hangat,<br><strong>Tim {$this->appName}</strong></p>";

        return new Content(
            view: 'emails.custom_layout',
            with: [
                'title' => 'Aktivasi QRIS Terpusat Ditolak',
                'appName' => $this->appName,
                'headerBg' => 'linear-gradient(135deg, #EF4444 0%, #DC2626 100%)', // Red gradient
                'body' => $bodyHtml,
            ]
        );
    }
}
