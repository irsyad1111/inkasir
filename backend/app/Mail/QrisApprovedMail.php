<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class QrisApprovedMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public string $ownerName,
        public string $storeName,
        public string $appName
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "🎉 [AKTIVASI QRIS BERHASIL] Layanan QRIS Terpusat Toko {$this->storeName} Aktif!",
        );
    }

    public function content(): Content
    {
        $bodyHtml = "<p>Halo <strong>{$this->ownerName}</strong>,</p>";
        $bodyHtml .= "<p>Selamat! Pendaftaran verifikasi identitas untuk toko <strong>{$this->storeName}</strong> telah berhasil ditinjau dan <strong>DISETUJUI</strong> oleh Super Admin.</p>";
        $bodyHtml .= "<p>Fitur <strong>QRIS Terpusat (InKasir)</strong> kini telah aktif sepenuhnya untuk toko Anda. Pelanggan Anda dapat melakukan pembayaran langsung melalui scan barcode QRIS di mesin kasir POS, dan dana pembayaran akan masuk secara real-time ke Saldo Toko Anda.</p>";
        $bodyHtml .= "<p>Silakan buka panel toko Anda untuk mulai melihat statistik saldo QRIS terkumpul.</p>";
        $bodyHtml .= "<br><p>Salam hangat,<br><strong>Tim {$this->appName}</strong></p>";

        return new Content(
            view: 'emails.custom_layout',
            with: [
                'title' => 'Aktivasi QRIS Terpusat Berhasil',
                'appName' => $this->appName,
                'headerBg' => 'linear-gradient(135deg, #10B981 0%, #059669 100%)', // Emerald green
                'body' => $bodyHtml,
            ]
        );
    }
}
