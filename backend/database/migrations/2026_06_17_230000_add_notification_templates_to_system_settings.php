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
            'wa_template_otp' => "🔐 *Kode OTP {app_name}*\n\nKode verifikasi Anda: *{otp_code}*\n\n⏱️ Berlaku selama {expiry_minutes} menit.\n\n_Jangan bagikan kode ini kepada siapapun._",
            
            'wa_template_billing' => "💳 *Tagihan Langganan {app_name}*\n\nHalo *{owner_name}*,\nTerima kasih telah mendaftarkan toko *{store_name}*!\n\nBerikut adalah rincian tagihan langganan Anda:\n• Paket: *{plan_name}*\n• Siklus: *{billing_cycle}*\n• Total Bayar: *{plan_price}*\n\nSilakan lakukan pembayaran melalui link berikut:\n🔗 {checkout_url}\n\n⏱️ _Harap selesaikan pembayaran agar akun Anda segera aktif._\n\nSalam,\nTim {app_name}",
            
            'wa_template_billing_fallback' => "💳 *Tagihan Langganan {app_name}*\n\nHalo *{owner_name}*,\nTerima kasih telah mendaftarkan toko *{store_name}*!\n\nBerikut adalah rincian tagihan langganan Anda:\n• Paket: *{plan_name}*\n• Siklus: *{billing_cycle}*\n• Total Bayar: *{plan_price}*\n\n⚠️ *Pembayaran Otomatis Sedang Gangguan*\nMetode pembayaran instan sedang dalam pemeliharaan. Silakan hubungi Administrator untuk mendapatkan nomor rekening transfer atau aktivasi manual:\n📞 https://wa.me/6285706396393\n\nSalam,\nTim {app_name}",
            
            'wa_template_payment_success' => "✅ *Pembayaran Berhasil & Akun Aktif!*\n\nHalo *{owner_name}*,\nTerima kasih! Pembayaran langganan untuk toko *{store_name}* telah berhasil dikonfirmasi dan diverifikasi otomatis oleh sistem.\n\nBerikut rincian akun Anda:\n• Nama Toko: *{store_name}*\n• Paket Aktif: *{plan_name}*\n• Siklus Tagihan: *{billing_cycle}*\n• Status Akun: *AKTIF* 🟢\n\nSilakan masuk ke panel admin Anda melalui tautan di bawah ini untuk mulai bertransaksi:\n🔗 {app_url}\n\nSalam hangat,\nTim {app_name}",
            
            'email_subject_otp' => "Kode OTP Pendaftaran {app_name} — {otp_code}",
            
            'email_template_otp' => "Halo! Anda baru saja mendaftar di <strong>{app_name}</strong>. Gunakan kode OTP di bawah ini untuk memverifikasi akun Anda.\n\n<div style=\"background: #f8fafc; border: 2px dashed #00c6a2; border-radius: 14px; padding: 28px; text-align: center; margin: 28px 0;\">\n    <div style=\"font-size: 52px; font-weight: 900; letter-spacing: 12px; color: #0f172a; font-family: 'Courier New', monospace;\">{otp_code}</div>\n    <div style=\"font-size: 13px; color: #94a3b8; margin-top: 10px;\">⏱️ Kode berlaku selama <strong>{expiry_minutes} menit</strong></div>\n</div>\n\nMasukkan kode ini di halaman pendaftaran. Jangan berikan kode ini kepada siapapun, termasuk tim support kami.\n\n<div style=\"background: #fff7ed; border-left: 4px solid #fb923c; border-radius: 8px; padding: 14px 18px; font-size: 13px; color: #9a3412; margin-top: 24px;\">\n    ⚠️ Jika Anda tidak mendaftar di {app_name}, abaikan email ini. Tidak ada tindakan lebih lanjut yang diperlukan.\n</div>",
            
            'email_subject_payment_success' => "Pembayaran Sukses & Akun Aktif 🎉 — {store_name}",
            
            'email_template_payment_success' => "Halo <strong>{store_name}</strong>,\n\nTerima kasih! Pembayaran langganan toko Anda telah disetujui (ACC) dan diverifikasi oleh tim Superadmin kami. Lisensi toko Anda kini telah <strong>aktif sepenuhnya</strong>.\n\n<div style=\"background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 14px; padding: 24px; margin: 28px 0;\">\n    <div style=\"font-size: 16px; font-weight: 700; color: #0f172a; margin-bottom: 16px; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px;\">Ringkasan Berlangganan</div>\n    <div style=\"display: flex; justify-content: space-between; margin-bottom: 10px; font-size: 14px;\">\n        <span style=\"color: #64748b;\">Nama Toko:</span>\n        <span style=\"color: #0f172a; font-weight: 600;\">{store_name}</span>\n    </div>\n    <div style=\"display: flex; justify-content: space-between; margin-bottom: 10px; font-size: 14px;\">\n        <span style=\"color: #64748b;\">Paket Langganan:</span>\n        <span style=\"color: #0f172a; font-weight: 600;\">{plan_name}</span>\n    </div>\n    <div style=\"display: flex; justify-content: space-between; margin-bottom: 10px; font-size: 14px;\">\n        <span style=\"color: #64748b;\">Siklus Tagihan:</span>\n        <span style=\"color: #0f172a; font-weight: 600;\">{billing_cycle}</span>\n    </div>\n    <div style=\"display: flex; justify-content: space-between; margin-bottom: 10px; font-size: 14px;\">\n        <span style=\"color: #64748b;\">Jumlah Pembayaran:</span>\n        <span style=\"color: #0f172a; font-weight: 600;\">{amount}</span>\n    </div>\n    <div style=\"display: flex; justify-content: space-between; margin-top: 12px; border-top: 1px dashed #cbd5e1; padding-top: 12px; font-size: 14px;\">\n        <span style=\"color: #64748b;\">Berlaku Hingga:</span>\n        <span style=\"color: #ef4444; font-weight: 600;\">{end_date}</span>\n    </div>\n</div>\n\nSilakan masuk ke panel admin utama atau aplikasi mobile untuk mulai menikmati seluruh fitur langganan premium Anda.\n\n<div style=\"text-align: center; margin: 36px 0 20px;\">\n    <a href=\"{app_url}\" target=\"_blank\" style=\"display: inline-block; background-color: #FF4F18; color: #ffffff !important; font-weight: 700; font-size: 14px; text-decoration: none; padding: 14px 32px; border-radius: 12px; box-shadow: 0 4px 14px rgba(255, 79, 24, 0.3);\">Masuk ke Dashboard Admin</a>\n</div>",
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
            'wa_template_otp',
            'wa_template_billing',
            'wa_template_billing_fallback',
            'wa_template_payment_success',
            'email_subject_otp',
            'email_template_otp',
            'email_subject_payment_success',
            'email_template_payment_success'
        ])->delete();
    }
};
