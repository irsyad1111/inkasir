<?php

namespace App\Mail;

use App\Models\PurchaseOrder;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class PurchaseOrderCreatedMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public PurchaseOrder $purchaseOrder,
        public string $ownerName
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "📦 [Purchase Order Baru] #{$this->purchaseOrder->po_number} Telah Dibuat",
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.purchase_order_created',
        );
    }
}
