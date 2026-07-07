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
        public float $adminFee,
        public float $netAmount,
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
        $formattedFee = "Rp " . number_format($this->adminFee, 0, ',', '.');
        $formattedNet = "Rp " . number_format($this->netAmount, 0, ',', '.');

        $receiptLink = $this->receipt;
        if (filter_var($this->receipt, FILTER_VALIDATE_URL) || str_contains($this->receipt, 'http://') || str_contains($this->receipt, 'https://')) {
            $receiptLink = "<a href=\"{$this->receipt}\" target=\"_blank\" style=\"color: #10B981; font-weight: bold; text-decoration: underline;\">Lihat Foto Bukti Transfer (Klik Disini)</a>";
        }

        $bodyHtml = "<p>Halo pengelola toko <strong>{$this->storeName}</strong>,</p>";
        $bodyHtml .= "<p>Permohonan penarikan saldo QRIS Terpusat Anda telah disetujui dan berhasil dicairkan oleh Super Admin.</p>";
        $bodyHtml .= "<div style=\"background: #f8fafc; padding: 16px; border-radius: 8px; border: 1px solid #e2e8f0; margin: 16px 0; font-size: 14px; line-height: 24px;\">";
        $bodyHtml .= "<strong>Rincian Pencairan Dana:</strong><br>";
        $bodyHtml .= "• Nominal Penarikan Kotor: <strong>{$formattedAmount}</strong><br>";
        $bodyHtml .= "• Biaya Penarikan (Admin): <strong style=\"color: #ef4444;\">{$formattedFee}</strong><br>";
        $bodyHtml .= "• Uang Bersih Diterima: <strong style=\"color: #10b981;\">{$formattedNet}</strong><br>";
        $bodyHtml .= "• Rekening Tujuan: <strong>{$this->bankName} - {$this->accountNumber}</strong><br>";
        $bodyHtml .= "• Bukti Transfer: <strong>{$receiptLink}</strong>";
        $bodyHtml .= "</div>";
        $bodyHtml .= "<p>Dana bersih telah ditransfer ke rekening bank Anda. Harap periksa mutasi rekening Anda secara berkala.</p>";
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
