<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class LowStockAlertMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public string $tenantName,
        public string $branchName,
        public string $productName,
        public ?string $sku,
        public float $currentStock,
        public float $threshold,
        public string $loginUrl
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "🚨 [PERINGATAN STOK MENIPIS] Produk {$this->productName} di {$this->branchName} Menipis!",
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.low_stock',
        );
    }
}
