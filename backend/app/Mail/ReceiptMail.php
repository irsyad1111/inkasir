<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class ReceiptMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public string $tenantName,
        public string $transactionCode,
        public string $date,
        public string $cashierName,
        public string $memberName,
        public array $items,
        public float $subtotal,
        public float $discount,
        public float $tax,
        public float $total,
        public float $paidAmount,
        public float $changeAmount
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "🧾 Nota Pembayaran {$this->transactionCode} — {$this->tenantName}",
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.receipt',
        );
    }
}
