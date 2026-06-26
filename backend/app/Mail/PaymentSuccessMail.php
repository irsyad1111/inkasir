<?php

namespace App\Mail;

use App\Models\TenantSubscription;
use App\Models\SystemSetting;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class PaymentSuccessMail extends Mailable
{
    use Queueable, SerializesModels;

    public TenantSubscription $subscription;
    public string $appName;
    public string $subjectStr;
    public string $bodyHtml;

    public function __construct(TenantSubscription $subscription)
    {
        $this->subscription = $subscription;
        $this->appName = SystemSetting::getVal('app_name') ?? env('APP_NAME', 'InKasir');

        $subjectTemplate = SystemSetting::getVal('email_subject_payment_success', 'Pembayaran Sukses & Akun Aktif 🎉 — {store_name}');
        $bodyTemplate = SystemSetting::getVal('email_template_payment_success', "Halo <strong>{store_name}</strong>,\n\nTerima kasih! Pembayaran langganan toko Anda telah disetujui (ACC) dan diverifikasi oleh tim Superadmin kami. Lisensi toko Anda kini telah <strong>aktif sepenuhnya</strong>.");

        $planName = $subscription->plan ? $subscription->plan->name : 'Premium';
        $billingCycle = $subscription->billing_cycle === 'yearly' ? 'Tahunan' : 'Bulanan';
        $amountStr = "Rp " . number_format($subscription->final_amount, 0, ',', '.');
        $endDateStr = \Carbon\Carbon::parse($subscription->end_date)->format('d F Y');
        $appUrl = config('app.url') ?? url('/');

        $placeholders = [
            'app_name' => $this->appName,
            'store_name' => $subscription->tenant->name,
            'plan_name' => $planName,
            'billing_cycle' => $billingCycle,
            'amount' => $amountStr,
            'end_date' => $endDateStr,
            'app_url' => $appUrl,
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
                'headerBg' => 'linear-gradient(135deg, #FF4F18 0%, #FF8A5B 100%)',
                'title' => 'Konfirmasi Pembayaran Sukses & Akun Aktif',
            ]
        );
    }
}
