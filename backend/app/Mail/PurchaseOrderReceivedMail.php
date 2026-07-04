<?php

namespace App\Mail;

use App\Models\PurchaseOrder;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class PurchaseOrderReceivedMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public PurchaseOrder $purchaseOrder,
        public string $ownerName,
        public string $receivedBy,
        public bool $fullyReceived
    ) {}

    public function envelope(): Envelope
    {
        $status = $this->fullyReceived ? 'LENGKAP' : 'SEBAGIAN';
        return new Envelope(
            subject: "✅ [Barang Masuk {$status}] PO #{$this->purchaseOrder->po_number} Telah Diterima",
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.purchase_order_received',
        );
    }
}
