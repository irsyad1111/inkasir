<?php

namespace App\Mail;

use App\Models\TenantSubscription;
use App\Models\SystemSetting;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class SubscriptionReminderMail extends Mailable
{
    use Queueable, SerializesModels;

    public TenantSubscription $subscription;
    public string $appName;
    public string $subjectStr;
    public string $bodyHtml;

    public function __construct(TenantSubscription $subscription, int $daysRemaining)
    {
        $this->subscription = $subscription;
        $this->appName = SystemSetting::getVal('app_name') ?? env('APP_NAME', 'InKasir');

        $subjectTemplate = SystemSetting::getVal('email_subject_subscription_reminder', 'Masa Aktif Langganan Toko {store_name} Sisa {days_remaining} Hari ⚠️');
        $bodyTemplate = SystemSetting::getVal('email_template_subscription_reminder', "Halo <strong>{owner_name}</strong>,<br><br>\n\nKami ingin menginformasikan bahwa masa aktif langganan paket <strong>{plan_name}</strong> untuk toko <strong>{store_name}</strong> akan segera berakhir dalam <strong>{days_remaining} hari lagi</strong> (jatuh tempo pada tanggal <strong>{expiry_date}</strong>).<br><br>\n\nHarap segera lakukan perpanjangan langganan sebelum tanggal jatuh tempo agar layanan kasir, laporan penjualan, dan sinkronisasi data tetap berjalan normal.");

        $planName = $subscription->plan ? $subscription->plan->name : 'Premium';
        $endDateStr = \Carbon\Carbon::parse($subscription->end_date)->format('d F Y');
        $appUrl = config('app.frontend_url', config('app.url')) . '/settings/billing';
        
        $owner = $subscription->tenant->users()->first();
        $ownerName = $owner ? $owner->name : $subscription->tenant->name;

        $placeholders = [
            'app_name' => $this->appName,
            'owner_name' => $ownerName,
            'store_name' => $subscription->tenant->name,
            'plan_name' => $planName,
            'days_remaining' => (string) $daysRemaining,
            'expiry_date' => $endDateStr,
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
                'title' => 'Peringatan Masa Aktif Langganan',
            ]
        );
    }
}
