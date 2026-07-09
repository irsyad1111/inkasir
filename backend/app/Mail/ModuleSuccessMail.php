<?php

namespace App\Mail;

use App\Models\TenantModule;
use App\Models\SystemSetting;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class ModuleSuccessMail extends Mailable
{
    use Queueable, SerializesModels;

    public TenantModule $tenantModule;
    public string $appName;
    public string $storeName;
    public string $ownerName;
    public string $moduleName;
    public string $billingCycle;
    public string $expiresAt;
    public string $amountStr;

    public function __construct(TenantModule $tenantModule)
    {
        $this->tenantModule = $tenantModule;
        $this->appName = SystemSetting::getVal('app_name') ?? env('APP_NAME', 'InKasir');
        
        $tenant = $tenantModule->tenant;
        $this->storeName = $tenant ? $tenant->name : 'Toko POS';
        
        // Dapatkan nama owner dari relasi user pertama tenant
        $owner = $tenant ? $tenant->users()->first() : null;
        $this->ownerName = $owner ? $owner->name : 'Mitra InKasir';

        $this->moduleName = $tenantModule->module_key === 'inwhatsapp' ? 'InWhatsApp Gateway' : ucwords(str_replace('_', ' ', $tenantModule->module_key));
        $this->billingCycle = $tenantModule->billing_cycle === 'yearly' ? 'Tahunan' : 'Bulanan';
        $this->expiresAt = $tenantModule->expires_at ? $tenantModule->expires_at->format('d F Y') : '-';
        $this->amountStr = "Rp " . number_format($tenantModule->final_amount, 0, ',', '.');
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "🎉 [AKTIVASI MODUL BERHASIL] Modul {$this->moduleName} Toko {$this->storeName} Aktif!",
        );
    }

    public function content(): Content
    {
        $bodyHtml = "<p>Halo <strong>{$this->ownerName}</strong>,</p>";
        $bodyHtml .= "<p>Terima kasih! Pembayaran untuk aktivasi modul tambahan toko Anda telah berhasil diverifikasi dan <strong>DISETUJUI</strong> oleh sistem kami.</p>";
        
        $bodyHtml .= "<div style='background-color: #f8fafc; border-radius: 12px; padding: 16px; margin: 20px 0; border: 1px solid #e2e8f0; font-size: 14px;'>";
        $bodyHtml .= "<table style='width: 100%; border-collapse: collapse;'>";
        $bodyHtml .= "<tr><td style='padding: 6px 0; color: #64748b;'>Toko/Outlet</td><td style='padding: 6px 0; font-weight: 600; text-align: right;'>{$this->storeName}</td></tr>";
        $bodyHtml .= "<tr><td style='padding: 6px 0; color: #64748b;'>Modul Aktif</td><td style='padding: 6px 0; font-weight: 600; text-align: right; color: #f06209;'>{$this->moduleName}</td></tr>";
        $bodyHtml .= "<tr><td style='padding: 6px 0; color: #64748b;'>Siklus Layanan</td><td style='padding: 6px 0; font-weight: 600; text-align: right;'>{$this->billingCycle}</td></tr>";
        $bodyHtml .= "<tr><td style='padding: 6px 0; color: #64748b;'>Jumlah Pembayaran</td><td style='padding: 6px 0; font-weight: 600; text-align: right;'>{$this->amountStr}</td></tr>";
        $bodyHtml .= "<tr><td style='padding: 6px 0; color: #64748b;'>Masa Berlaku Hingga</td><td style='padding: 6px 0; font-weight: 600; text-align: right; color: #10b981;'>{$this->expiresAt}</td></tr>";
        $bodyHtml .= "</table>";
        $bodyHtml .= "</div>";

        $bodyHtml .= "<p>Modul <strong>{$this->moduleName}</strong> kini telah aktif sepenuhnya untuk toko Anda. Silakan masuk ke panel admin Anda untuk langsung menggunakan fitur-fitur baru ini.</p>";
        $bodyHtml .= "<br><p>Salam hangat,<br><strong>Tim {$this->appName}</strong></p>";

        return new Content(
            view: 'emails.custom_layout',
            with: [
                'title' => 'Aktivasi Modul Berhasil',
                'appName' => $this->appName,
                'headerBg' => 'linear-gradient(135deg, #f06209 0%, #ff8a5b 100%)', // Brand orange
                'body' => $bodyHtml,
            ]
        );
    }
}
