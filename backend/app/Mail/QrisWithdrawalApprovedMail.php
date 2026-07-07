<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class QrisWithdrawalApprovedMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public string $storeName,
        public float $amount,
        public string $bankName,
        public string $accountNumber,
        public string $receipt,
        public string $appName
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "💸 [PENCAIRAN SALDO BERHASIL] Dana Penarikan Toko {$this->storeName} Telah Ditransfer!",
        );
    }

    public function content(): Content
    {
        $formattedAmount = "Rp " . number_format($this->amount, 0, ',', '.');
        $bodyHtml = "<p>Halo pengelola toko <strong>{$this->storeName}</strong>,</p>";
        $bodyHtml .= "<p>Permohonan penarikan saldo QRIS Terpusat Anda telah disetujui dan berhasil dicairkan oleh Super Admin.</p>";
        $bodyHtml .= "<div style=\"background: #f8fafc; padding: 16px; border-radius: 8px; border: 1px solid #e2e8f0; margin: 16px 0;\">";
        $bodyHtml .= "<strong>Rincian Pencairan Dana:</strong><br>";
        $bodyHtml .= "• Nominal Penarikan: <strong>{$formattedAmount}</strong><br>";
        $bodyHtml .= "• Rekening Tujuan: <strong>{$this->bankName} - {$this->accountNumber}</strong><br>";
        $bodyHtml .= "• Keterangan / Ref Transfer: <strong>{$this->receipt}</strong>";
        $bodyHtml .= "</div>";
        $bodyHtml .= "<p>Dana telah ditransfer ke rekening bank Anda. Harap periksa mutasi rekening Anda secara berkala.</p>";
        $bodyHtml .= "<br><p>Salam hangat,<br><strong>Tim {$this->appName}</strong></p>";

        return new Content(
            view: 'emails.custom_layout',
            with: [
                'title' => 'Pencairan Saldo QRIS Sukses',
                'appName' => $this->appName,
                'headerBg' => 'linear-gradient(135deg, #10B981 0%, #059669 100%)', // Emerald green
                'body' => $bodyHtml,
            ]
        );
    }
}
