<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use App\Models\SystemSetting;

return new class extends Migration
{
    public function up(): void
    {
        $templates = [
            'subscription_reminder_days' => '7,3,1',
            
            'wa_template_subscription_reminder' => "⚠️ *[PERINGATAN: MASA AKTIF LANGGANAN HAMPIR HABIS]* ⚠️\n\nHalo Kak *{owner_name}*,\nMasa aktif langganan paket *{plan_name}* untuk toko *{store_name}* akan segera habis dalam *{days_remaining} hari lagi* (jatuh tempo pada tanggal {expiry_date}).\n\nSilakan lakukan perpanjangan langganan melalui dashboard admin Anda agar operasional kasir toko tidak terganggu:\n🔗 {app_url}\n\nTerima kasih atas kepercayaan Anda menggunakan {app_name}!\n\nSalam,\nTim {app_name}",
            
            'email_subject_subscription_reminder' => "Masa Aktif Langganan Toko {store_name} Sisa {days_remaining} Hari ⚠️",
            
            'email_template_subscription_reminder' => "Halo <strong>{owner_name}</strong>,<br><br>\n\nKami ingin menginformasikan bahwa masa aktif langganan paket <strong>{plan_name}</strong> untuk toko <strong>{store_name}</strong> akan segera berakhir dalam <strong>{days_remaining} hari lagi</strong> (jatuh tempo pada tanggal <strong>{expiry_date}</strong>).<br><br>\n\nHarap segera lakukan perpanjangan langganan sebelum tanggal jatuh tempo agar layanan kasir, laporan penjualan, dan sinkronisasi data tetap berjalan normal.<br><br>\n\n<div style=\"text-align: center; margin: 30px 0;\">\n    <a href=\"{app_url}\" target=\"_blank\" style=\"display: inline-block; background-color: #FF4F18; color: #ffffff !important; font-weight: 700; font-size: 14px; text-decoration: none; padding: 14px 32px; border-radius: 12px; box-shadow: 0 4px 14px rgba(255, 79, 24, 0.3);\">Perpanjang Langganan Sekarang</a>\n</div>\n\nTerima kasih atas kerja sama dan kepercayaan Anda menggunakan {app_name}.<br><br>\n\nSalam hangat,<br>\n<strong>Tim {app_name}</strong>",
        ];

        foreach ($templates as $key => $value) {
            SystemSetting::updateOrCreate(
                ['key' => $key],
                ['value' => $value]
            );
        }
    }

    public function down(): void
    {
        SystemSetting::whereIn('key', [
            'subscription_reminder_days',
            'wa_template_subscription_reminder',
            'email_subject_subscription_reminder',
            'email_template_subscription_reminder'
        ])->delete();
    }
};
