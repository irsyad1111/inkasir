<?php

namespace App\Http\Controllers\Api\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\SystemSetting;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;
use App\Models\User;
use App\Models\Tenant;

class SystemSettingsController extends Controller
{
    private function getDefaults(): array
    {
        return [
            'app_name'                       => env('APP_NAME', 'InKasir'),
            'app_logo'                       => null,
            'app_version'                    => 'v1.0.0',
            'superadmin_email'               => 'admin@inkasir.com',
            'currency_symbol'                => 'Rp',
            'digiflazz_username'             => env('DIGIFLAZZ_USERNAME', ''),
            'digiflazz_api_key'              => env('DIGIFLAZZ_API_KEY', ''),
            'duitku_merchant_code'           => env('DUITKU_MERCHANT_CODE', ''),
            'duitku_api_key'                 => env('DUITKU_API_KEY', ''),
            'duitku_sandbox'                 => env('DUITKU_SANDBOX', '1'),
            'inwhatsapp_url'                 => env('INWHATSAPP_URL', 'http://localhost:5001'),
            'inwhatsapp_api_key'             => env('INWHATSAPP_API_KEY', 'inwhatsapp_secret'),
            'whatsapp_gateway'               => 'inwhatsapp', // inwhatsapp or meta
            'meta_whatsapp_token'            => env('META_WHATSAPP_TOKEN', ''),
            'meta_whatsapp_phone_number_id'  => env('META_WHATSAPP_PHONE_NUMBER_ID', ''),
            'meta_whatsapp_waba_id'          => env('META_WHATSAPP_WABA_ID', ''),
            'meta_whatsapp_verify_token'     => env('META_WHATSAPP_VERIFY_TOKEN', 'inkasir_waba_secret'),
            'inwhatsapp_price_monthly'       => '35000',
            'inwhatsapp_price_yearly'        => '350000',
            'inabsen_price_monthly'          => '20000',
            'inabsen_price_yearly'           => '200000',
            'inmarketplace_price_monthly'    => '50000',
            'inmarketplace_price_yearly'     => '500000',
            'inmarketplace_url'              => env('INMARKETPLACE_URL', 'http://localhost:5002'),
            'tutorial_inwhatsapp_url'        => 'http://localhost:5001/qr',
            'tutorial_duitku_url'            => 'https://www.duitku.com',
            'firebase_credentials'           => env('FIREBASE_CREDENTIALS', ''), // Firebase service account JSON
            'sales_system_enabled'           => '1',
            'sales_default_commission_type'  => 'percentage',
            'sales_default_commission_value' => '10',
            'help_content'                   => "### BANTUAN & FAQ INKASIR POS\n\nSelamat datang di portal bantuan InKasir POS!\n\n**1. Bagaimana Cara Memulai Penjualan?**\nBuka Menu POS (Kasir), pilih cabang, buka sesi kasir dengan mengisi saldo awal, lalu pilih produk untuk checkout.\n\n**2. Bagaimana Mengintegrasikan Printer Bluetooth?**\nAktifkan Bluetooth di handphone Anda, buka pengaturan printer di aplikasi mobile, dan pasangkan perangkat thermal printer Anda.\n\n**3. Layanan Dukungan Pelanggan (Customer Support):**\nWhatsApp Support: +62 822-1234-5678\nEmail: support@inkasir.com",
            'privacy_policy_content'         => "### KEBIJAKAN PRIVASI INKASIR POS\n\n*Terakhir Diperbarui: 29 Mei 2026*\n\nKebijakan Privasi ini menjelaskan bagaimana InKasir POS mengumpulkan, menggunakan, dan melindungi informasi pribadi serta data transaksi toko Anda.\n\n**1. Pengumpulan Informasi**\nKami mengumpulkan informasi pendaftaran akun (nama, email, nomor telepon) dan data transaksi internal guna kelancaran pembukuan dan analisis bisnis.\n\n**2. Perlindungan Data**\nSeluruh data transaksi and informasi dienkripsi menggunakan sistem keamanan SSL modern dan tidak akan pernah dibagikan kepada pihak ketiga manapun.\n\n**3. Hak Pengguna**\nAnda memiliki hak penuh untuk mengunduh rekap data, mengubah informasi toko, dan menghapus akun jika sudah tidak berlangganan.",
            'about_us_content'               => "### TENTANG KAMI\n\n**InKasir** adalah sistem kasir Point of Sale (POS) digital terintegrasi yang dirancang khusus untuk memajukan perekonomian bisnis UMKM hingga skala Enterprise di Indonesia.\n\nMisi kami adalah menyediakan teknologi kasir retail modern, absensi karyawan, hingga integrasi stock marketplace (Tiktok) secara mudah, aman, dan terjangkau.\n\n**Detail Aplikasi:**\n• Versi Sistem: v1.0.0\n• Infrastruktur: Global Cloud Server\n• Keamanan: Enkripsi SSL Tingkat Bank",
            'contact_us_content'             => "### HUBUNGI KAMI\n\nApakah Anda memiliki pertanyaan atau membutuhkan bantuan operasional? Tim support kami siap melayani Anda:\n\n- **WhatsApp Support:** [0822-1234-5678](https://wa.me/6282212345678)\n- **Email Layanan:** support@inkasir.com\n- **Jam Operasional:** Senin - Minggu (08:00 - 22:00 WIB)\n- **Alamat Kantor:** Jl. Merdeka No. 123, Jakarta, Indonesia",
            'tips_hari_ini_enabled'          => '1',
            'tips_hari_ini_text'             => "Promo 'Happy Hour' biasanya meningkatkan penjualan kopi hingga 25% di pagi hari.",
            'home_popup_enabled'             => '0',
            'home_popup_image'               => null,

            // Notification Templates Default fallbacks
            'wa_template_otp' => "🔐 *Kode OTP {app_name}*\n\nKode verifikasi Anda: *{otp_code}*\n\n⏱️ Berlaku selama {expiry_minutes} menit.\n\n_Jangan bagikan kode ini kepada siapapun._",
            'wa_template_billing' => "💳 *Tagihan Langganan {app_name}*\n\nHalo *{owner_name}*,\nTerima kasih telah mendaftarkan toko *{store_name}*!\n\nBerikut adalah rincian tagihan langganan Anda:\n• Paket: *{plan_name}*\n• Siklus: *{billing_cycle}*\n• Total Bayar: *{plan_price}*\n\nSilakan lakukan pembayaran melalui link berikut:\n🔗 {checkout_url}\n\n⏱️ _Harap selesaikan pembayaran agar akun Anda segera aktif._\n\nSalam,\nTim {app_name}",
            'wa_template_billing_fallback' => "💳 *Tagihan Langganan {app_name}*\n\nHalo *{owner_name}*,\nTerima kasih telah mendaftarkan toko *{store_name}*!\n\nBerikut adalah rincian tagihan langganan Anda:\n• Paket: *{plan_name}*\n• Siklus: *{billing_cycle}*\n• Total Bayar: *{plan_price}*\n\n⚠️ *Pembayaran Otomatis Sedang Gangguan*\nMetode pembayaran instan sedang dalam pemeliharaan. Silakan hubungi Administrator untuk mendapatkan nomor rekening transfer atau aktivasi manual:\n📞 https://wa.me/6285706396393\n\nSalam,\nTim {app_name}",
            'wa_template_payment_success' => "✅ *Pembayaran Berhasil & Akun Aktif!*\n\nHalo *{owner_name}*,\nTerima kasih! Pembayaran langganan untuk toko *{store_name}* telah berhasil dikonfirmasi dan diverifikasi otomatis oleh sistem.\n\nBerikut rincian akun Anda:\n• Nama Toko: *{store_name}*\n• Paket Aktif: *{plan_name}*\n• Siklus Tagihan: *{billing_cycle}*\n• Status Akun: *AKTIF* 🟢\n\nSilakan masuk ke panel admin Anda melalui tautan di bawah ini untuk mulai bertransaksi:\n🔗 {app_url}\n\nSalam hangat,\nTim {app_name}",
            'email_subject_otp' => "Kode OTP Pendaftaran {app_name} — {otp_code}",
            'email_template_otp' => "Halo! Anda baru saja mendaftar di <strong>{app_name}</strong>. Gunakan kode OTP di bawah ini untuk memverifikasi akun Anda.\n\n<div style=\"background: #f8fafc; border: 2px dashed #00c6a2; border-radius: 14px; padding: 28px; text-align: center; margin: 28px 0;\">\n    <div style=\"font-size: 52px; font-weight: 900; letter-spacing: 12px; color: #0f172a; font-family: 'Courier New', monospace;\">{otp_code}</div>\n    <div style=\"font-size: 13px; color: #94a3b8; margin-top: 10px;\">⏱️ Kode berlaku selama <strong>{expiry_minutes} menit</strong></div>\n</div>\n\nMasukkan kode ini di halaman pendaftaran. Jangan berikan kode ini kepada siapapun, termasuk tim support kami.\n\n<div style=\"background: #fff7ed; border-left: 4px solid #fb923c; border-radius: 8px; padding: 14px 18px; font-size: 13px; color: #9a3412; margin-top: 24px;\">\n    ⚠️ Jika Anda tidak mendaftar di {app_name}, abaikan email ini. Tidak ada tindakan lebih lanjut yang diperlukan.\n</div>",
            'email_subject_payment_success' => "Pembayaran Sukses & Akun Aktif 🎉 — {store_name}",
            'email_template_payment_success' => "Halo <strong>{store_name}</strong>,\n\nTerima kasih! Pembayaran langganan toko Anda telah disetujui (ACC) dan diverifikasi oleh tim Superadmin kami. Lisensi toko Anda kini telah <strong>aktif sepenuhnya</strong>.\n\n<div style=\"background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 14px; padding: 24px; margin: 28px 0;\">\n    <div style=\"font-size: 16px; font-weight: 700; color: #0f172a; margin-bottom: 16px; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px;\">Ringkasan Berlangganan</div>\n    <div style=\"display: flex; justify-content: space-between; margin-bottom: 10px; font-size: 14px;\">\n        <span style=\"color: #64748b;\">Nama Toko:</span>\n        <span style=\"color: #0f172a; font-weight: 600;\">{store_name}</span>\n    </div>\n    <div style=\"display: flex; justify-content: space-between; margin-bottom: 10px; font-size: 14px;\">\n        <span style=\"color: #64748b;\">Paket Langganan:</span>\n        <span style=\"color: #0f172a; font-weight: 600;\">{plan_name}</span>\n    </div>\n    <div style=\"display: flex; justify-content: space-between; margin-bottom: 10px; font-size: 14px;\">\n        <span style=\"color: #64748b;\">Siklus Tagihan:</span>\n        <span style=\"color: #0f172a; font-weight: 600;\">{billing_cycle}</span>\n    </div>\n    <div style=\"display: flex; justify-content: space-between; margin-bottom: 10px; font-size: 14px;\">\n        <span style=\"color: #64748b;\">Jumlah Pembayaran:</span>\n        <span style=\"color: #0f172a; font-weight: 600;\">{amount}</span>\n    </div>\n    <div style=\"display: flex; justify-content: space-between; margin-top: 12px; border-top: 1px dashed #cbd5e1; padding-top: 12px; font-size: 14px;\">\n        <span style=\"color: #64748b;\">Berlaku Hingga:</span>\n        <span style=\"color: #ef4444; font-weight: 600;\">{end_date}</span>\n    </div>\n</div>\n\nSilakan masuk ke panel admin utama atau aplikasi mobile untuk mulai menikmati seluruh fitur langganan premium Anda.\n\n<div style=\"text-align: center; margin: 36px 0 20px;\">\n    <a href=\"{app_url}\" target=\"_blank\" style=\"display: inline-block; background-color: #FF4F18; color: #ffffff !important; font-weight: 700; font-size: 14px; text-decoration: none; padding: 14px 32px; border-radius: 12px; box-shadow: 0 4px 14px rgba(255, 79, 24, 0.3);\">Masuk ke Dashboard Admin</a>\n</div>",

            // Subscription Expiry Reminder Settings
            'subscription_reminder_days'           => '7,3,1',
            'wa_template_subscription_reminder'    => "⚠️ *[PERINGATAN: MASA AKTIF LANGGANAN HAMPIR HABIS]* ⚠️\n\nHalo Kak *{owner_name}*,\nMasa aktif langganan paket *{plan_name}* untuk toko *{store_name}* akan segera habis dalam *{days_remaining} hari lagi* (jatuh tempo pada tanggal {expiry_date}).\n\nSilakan lakukan perpanjangan langganan melalui dashboard admin Anda agar operasional kasir toko tidak terganggu:\n🔗 {app_url}\n\nTerima kasih atas kepercayaan Anda menggunakan {app_name}!\n\nSalam,\nTim {app_name}",
            'email_subject_subscription_reminder'  => "Masa Aktif Langganan Toko {store_name} Sisa {days_remaining} Hari ⚠️",
            'email_template_subscription_reminder' => "Halo <strong>{owner_name}</strong>,<br><br>\n\nKami ingin menginformasikan bahwa masa aktif langganan paket <strong>{plan_name}</strong> untuk toko <strong>{store_name}</strong> akan segera berakhir dalam <strong>{days_remaining} hari lagi</strong> (jatuh tempo pada tanggal <strong>{expiry_date}</strong>).<br><br>\n\nHarap segera lakukan perpanjangan langganan sebelum tanggal jatuh tempo agar layanan kasir, laporan penjualan, dan sinkronisasi data tetap berjalan normal.<br><br>\n\n<div style=\"text-align: center; margin: 30px 0;\">\n    <a href=\"{app_url}\" target=\"_blank\" style=\"display: inline-block; background-color: #FF4F18; color: #ffffff !important; font-weight: 700; font-size: 14px; text-decoration: none; padding: 14px 32px; border-radius: 12px; box-shadow: 0 4px 14px rgba(255, 79, 24, 0.3);\">Perpanjang Langganan Sekarang</a>\n</div>\n\nTerima kasih atas kerja sama dan kepercayaan Anda menggunakan {app_name}.<br><br>\n\nSalam hangat,<br>\n<strong>Tim {app_name}</strong>",
            
            // CS Support Contacts
            'support_whatsapp'                     => '6281234567890',
            'support_email'                        => 'support@inkasir.com',

            // Version & Release Management
            'web_version'                          => 'v1.0.0',
            'web_release_notes'                    => "• Rilis perdana Web Panel InKasir\n• Manajemen produk dan multi-cabang\n• Analisis laporan keuangan terpadu",
            'app_release_notes'                    => "• Rilis perdana Aplikasi Mobile InKasir Owner\n• Log transaksi real-time dan notifikasi penjualan\n• Dashboard statistik performa outlet",
            
            // Mobile Force Update Configs
            'mobile_app_version'                   => '1.0.0',
            'mobile_force_update'                  => '0',
            'mobile_playstore_url'                 => 'https://play.google.com/store/apps/details?id=com.inkasir',
            'qris_activation_enabled'              => '1',

            // Global PPOB switch
            'ppob_enabled'                         => '0',

            // Active Payment Gateway Settings
            'active_payment_gateway'               => 'tripay',
            'payment_gateway_duitku_enabled'       => '1',
            'payment_gateway_xendit_enabled'       => '1',
            'payment_gateway_midtrans_enabled'     => '0',
            'payment_gateway_tripay_enabled'       => '1',
            'payment_gateway_manual_enabled'       => '1',
            'midtrans_merchant_id'                 => '',
            'midtrans_client_key'                  => '',
            'midtrans_server_key'                  => '',
            'midtrans_sandbox'                     => '1',
            'tripay_merchant_code'                 => '',
            'tripay_api_key'                       => '',
            'tripay_private_key'                   => '',
            'tripay_sandbox'                       => '1',
            'manual_payment_instructions'          => "Silakan transfer pembayaran Anda ke rekening bank berikut:\n\n🏦 **Bank Central Asia (BCA)**\nNo. Rekening: **1234-567-890**\nAtas Nama: **PT InKasir POS Indonesia**\n\n🏦 **Bank Mandiri**\nNo. Rekening: **0987-654-321**\nAtas Nama: **PT InKasir POS Indonesia**\n\nSetelah melakukan transfer, silakan konfirmasi pembayaran Anda dengan mengirimkan bukti transfer melalui WhatsApp ke Admin CS kami di link bawah ini.",
            'qris_withdrawal_fee'                  => '5000',
            'xendit_api_key'                       => '',
            'xendit_webhook_token'                 => '',
            'xendit_sandbox_mode'                  => '1',
            'xendit_platform_fee_percent'          => '2',
            'xendit_master_account_id'             => '',
            'api_co_id_key'                        => '',
            'gemini_api_key'                       => env('GEMINI_API_KEY', ''),
        ];
    }

    /**
     * GET /api/super-admin/system-settings
     */
    public function index()
    {
        $defaults = $this->getDefaults();
        $settings = [];

        foreach ($defaults as $key => $defaultVal) {
            $dbVal = SystemSetting::getVal($key);
            if ($key === 'app_logo' && $dbVal) {
                $settings[$key] = Storage::disk('public')->url($dbVal);
            } elseif ($key === 'home_popup_image' && $dbVal) {
                $settings[$key] = Storage::disk('public')->url($dbVal);
            } else {
                $settings[$key] = $dbVal !== null ? $dbVal : $defaultVal;
            }
        }

        return response()->json($settings);
    }

    /**
     * PUT /api/super-admin/system-settings
     */
    public function update(Request $request)
    {
        \Illuminate\Support\Facades\Log::info('SystemSettingsController update request payload: ', $request->all());

        try {
            $data = $request->validate([
            'app_name'                       => 'sometimes|required|string|max:100',
            'app_version'                    => 'nullable|string|max:50',
            'superadmin_email'               => 'nullable|email|max:100',
            'currency_symbol'                => 'nullable|string|max:10',
            'digiflazz_username'             => 'nullable|string|max:100',
            'digiflazz_api_key'              => 'nullable|string|max:200',
            'duitku_merchant_code'           => 'nullable|string|max:100',
            'duitku_api_key'                 => 'nullable|string|max:200',
            'duitku_sandbox'                 => 'nullable|string|in:0,1',
            'firebase_credentials'           => 'nullable|string',
            'sales_system_enabled'           => 'nullable|string|in:0,1',
            'sales_default_commission_type'  => 'nullable|string|in:percentage,fixed,flat',
            'sales_default_commission_value' => 'nullable|numeric|min:0',
            'help_content'                   => 'nullable|string',
            'privacy_policy_content'         => 'nullable|string',
            'about_us_content'               => 'nullable|string',
            'contact_us_content'             => 'nullable|string',
            'tips_hari_ini_enabled'          => 'nullable|string|in:0,1',
            'tips_hari_ini_text'             => 'nullable|string',
            'home_popup_enabled'             => 'nullable|string|in:0,1',
            'inwhatsapp_url'                 => 'nullable|string|max:255',
            'inwhatsapp_api_key'             => 'nullable|string|max:255',
            'whatsapp_gateway'               => 'sometimes|string|in:inwhatsapp,meta',
            'meta_whatsapp_token'            => 'nullable|string',
            'meta_whatsapp_phone_number_id'  => 'nullable|string|max:100',
            'meta_whatsapp_waba_id'          => 'nullable|string|max:100',
            'meta_whatsapp_verify_token'     => 'nullable|string|max:255',
            'inwhatsapp_price_monthly'       => 'nullable|numeric|min:0',
            'inwhatsapp_price_yearly'        => 'nullable|numeric|min:0',
            'inabsen_price_monthly'          => 'nullable|numeric|min:0',
            'inabsen_price_yearly'           => 'nullable|numeric|min:0',
            'inmarketplace_price_monthly'    => 'nullable|numeric|min:0',
            'inmarketplace_price_yearly'     => 'nullable|numeric|min:0',
            'inmarketplace_url'              => 'nullable|string|max:255',
            'tutorial_inwhatsapp_url'        => 'nullable|string|max:255',
            'tutorial_duitku_url'            => 'nullable|url|max:255',
            
            // Notification Template Validations
            'wa_template_otp'                 => 'nullable|string',
            'wa_template_billing'             => 'nullable|string',
            'wa_template_billing_fallback'    => 'nullable|string',
            'wa_template_payment_success'     => 'nullable|string',
            'email_subject_otp'               => 'nullable|string|max:200',
            'email_template_otp'              => 'nullable|string',
            'email_subject_payment_success'   => 'nullable|string|max:200',
            'email_template_payment_success'  => 'nullable|string',

            // Subscription Reminder validations
            'subscription_reminder_days'           => 'nullable|string|max:100',
            'wa_template_subscription_reminder'    => 'nullable|string',
            'email_subject_subscription_reminder'  => 'nullable|string|max:200',
            'email_template_subscription_reminder' => 'nullable|string',

            // CS Support Contacts
            'support_whatsapp'                     => 'nullable|string|max:50',
            'support_email'                        => 'nullable|string|max:100',

            // Version & Release Management
            'web_version'                          => 'nullable|string|max:50',
            'web_release_notes'                    => 'nullable|string',
            'app_release_notes'                    => 'nullable|string',

            // Mobile Force Update
            'mobile_app_version'                   => 'nullable|string|max:50',
            'mobile_force_update'                  => 'nullable|string|in:0,1',
            'mobile_playstore_url'                 => 'nullable|url|max:500',
            'qris_activation_enabled'              => 'nullable|string|in:0,1',

            // Global PPOB switch
            'ppob_enabled'                         => 'nullable|string|in:0,1',

            // Active Payment Gateway Settings
            'active_payment_gateway'               => 'sometimes|required|string|in:duitku,xendit,midtrans,tripay,manual',
            'payment_gateway_duitku_enabled'       => 'nullable|string|in:0,1',
            'payment_gateway_xendit_enabled'       => 'nullable|string|in:0,1',
            'payment_gateway_midtrans_enabled'     => 'nullable|string|in:0,1',
            'payment_gateway_tripay_enabled'       => 'nullable|string|in:0,1',
            'payment_gateway_manual_enabled'       => 'nullable|string|in:0,1',
            'midtrans_merchant_id'                 => 'nullable|string|max:100',
            'midtrans_client_key'                  => 'nullable|string|max:200',
            'midtrans_server_key'                  => 'nullable|string|max:200',
            'midtrans_sandbox'                     => 'nullable|string|in:0,1',
            'tripay_merchant_code'                 => 'nullable|string|max:100',
            'tripay_api_key'                       => 'nullable|string|max:200',
            'tripay_private_key'                   => 'nullable|string|max:200',
            'tripay_sandbox'                       => 'nullable|string|in:0,1',
            'manual_payment_instructions'          => 'nullable|string',
            'rapidapi_key'                         => 'nullable|string|max:255',
            'rapidapi_host'                        => 'nullable|string|max:255',
            'xendit_api_key'                       => 'nullable|string|max:255',
            'xendit_webhook_token'                 => 'nullable|string|max:255',
            'xendit_sandbox_mode'                  => 'nullable|string|in:0,1',
            'xendit_platform_fee_percent'          => 'nullable|numeric|min:0|max:100',
            'xendit_master_account_id'             => 'nullable|string|max:255',
            'api_co_id_key'                        => 'nullable|string|max:255',
            'gemini_api_key'                       => 'nullable|string|max:255',
        ]);
        } catch (\Illuminate\Validation\ValidationException $e) {
            \Illuminate\Support\Facades\Log::error('SystemSettingsController update validation failed: ', $e->errors());
            throw $e;
        }

        foreach ($data as $key => $val) {
            SystemSetting::setVal($key, $val);
        }

        return response()->json(['message' => 'Pengaturan sistem berhasil disimpan.']);
    }

    /**
     * POST /api/super-admin/system-settings/logo
     */
    public function uploadLogo(Request $request)
    {
        $request->validate([
            'logo' => 'required|image|mimes:jpeg,jpg,png,webp|max:2048',
        ]);

        $oldLogo = SystemSetting::getVal('app_logo');
        if ($oldLogo && Storage::disk('public')->exists($oldLogo)) {
            Storage::disk('public')->delete($oldLogo);
        }

        $path = $request->file('logo')->store('system', 'public');
        SystemSetting::setVal('app_logo', $path);

        return response()->json([
            'message' => 'Logo aplikasi berhasil diupload.',
            'app_logo' => Storage::disk('public')->url($path),
        ]);
    }

    /**
     * POST /api/super-admin/system-settings/test-duitku
     * Test Duitku credentials by delegating to DuitkuService (correct endpoint + signature).
     */
    public function testDuitku()
    {
        $merchantCode = SystemSetting::getVal('duitku_merchant_code') ?? env('DUITKU_MERCHANT_CODE', '');
        $apiKey       = SystemSetting::getVal('duitku_api_key') ?? env('DUITKU_API_KEY', '');
        $sandboxVal   = SystemSetting::getVal('duitku_sandbox') ?? env('DUITKU_SANDBOX', '1');
        $sandbox      = ($sandboxVal === '1' || $sandboxVal === 1 || $sandboxVal === true || $sandboxVal === 'true');

        if (empty(trim((string)$merchantCode)) || empty(trim((string)$apiKey))) {
            return response()->json([
                'success' => false,
                'message' => 'Merchant Code atau API Key Duitku belum diisi di pengaturan.',
            ], 422);
        }

        $settings = [
            'duitku_merchant_code' => trim((string)$merchantCode),
            'duitku_api_key'       => trim((string)$apiKey),
            'duitku_sandbox'       => $sandboxVal,
        ];

        $mode = $sandbox ? 'sandbox' : 'production';
        $url  = $sandbox
            ? 'https://sandbox.duitku.com/webapi/api/merchant/v2/inquiry'
            : 'https://passport.duitku.com/webapi/api/merchant/v2/inquiry';

        try {
            $duitku = app(\App\Services\DuitkuService::class);
            $result = $duitku->createInvoice([
                'merchantOrderId' => 'TEST-CONN-' . time(),
                'paymentAmount'   => 10000,
                'productDetails'  => 'Uji Koneksi Duitku',
                'email'           => 'test@connection.check',
                'phoneNumber'     => '08000000000',
                'paymentMethod'   => 'BC', // Required by v2/inquiry; BC = BCA VA (lightest test)
                'callbackUrl'     => url('/api/payment/duitku/callback'),
                'returnUrl'       => rtrim(config('app.url', 'http://localhost'), '/') . '/return',
                'expiryPeriod'    => 60,
            ], $settings);

            return response()->json([
                'success'  => true,
                'message'  => 'Koneksi Duitku berhasil! Kredensial valid.',
                'mode'     => $mode,
                'endpoint' => $url,
            ]);
        } catch (\RuntimeException $e) {
            $msg    = $e->getMessage();
            $status = null;
            if (preg_match('/HTTP (\d{3})/', $msg, $m)) {
                $status = (int)$m[1];
            }
            return response()->json([
                'success'  => false,
                'message'  => $msg,
                'mode'     => $mode,
                'endpoint' => $url,
                'hint'     => $status === 401
                    ? "Pastikan Merchant Code dan API Key sesuai mode {$mode} di dashboard Duitku Anda."
                    : null,
            ], 422);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Gagal terhubung ke Duitku: ' . $e->getMessage(),
            ], 500);
        }
    }

    /**
     * POST /api/super-admin/system-settings/test-midtrans
     * Test Midtrans credentials by generating a dummy Snap API transaction.
     */
    public function testMidtrans()
    {
        $serverKey = SystemSetting::getVal('midtrans_server_key') ?? env('MIDTRANS_SERVER_KEY', '');
        $sandboxVal = SystemSetting::getVal('midtrans_sandbox') ?? env('MIDTRANS_SANDBOX', '1');
        $sandbox = ($sandboxVal === '1' || $sandboxVal === 1 || $sandboxVal === true || $sandboxVal === 'true');

        if (empty(trim((string)$serverKey))) {
            return response()->json([
                'success' => false,
                'message' => 'Midtrans Server Key belum diisi di pengaturan.',
            ], 422);
        }

        $url = $sandbox
            ? 'https://app.sandbox.midtrans.com/snap/v1/transactions'
            : 'https://app.midtrans.com/snap/v1/transactions';

        $mode = $sandbox ? 'sandbox' : 'production';

        try {
            $authHeader = 'Basic ' . base64_encode(trim((string)$serverKey) . ':');
            $response = \Illuminate\Support\Facades\Http::withHeaders([
                'Content-Type'  => 'application/json',
                'Accept'        => 'application/json',
                'Authorization' => $authHeader,
            ])->post($url, [
                'transaction_details' => [
                    'order_id'     => 'TEST-CONN-' . time(),
                    'gross_amount' => 10000,
                ],
            ]);

            if ($response->successful()) {
                return response()->json([
                    'success'  => true,
                    'message'  => 'Koneksi Midtrans berhasil! Kredensial valid.',
                    'mode'     => $mode,
                    'endpoint' => $url,
                ]);
            }

            $body = $response->json();
            $errorMsg = isset($body['error_messages']) ? implode(', ', $body['error_messages']) : $response->body();
            return response()->json([
                'success'  => false,
                'message'  => $errorMsg,
                'mode'     => $mode,
                'endpoint' => $url,
                'hint'     => $response->status() === 401
                    ? "Pastikan Server Key sesuai mode {$mode} di dashboard Midtrans Anda."
                    : null,
            ], 422);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Gagal terhubung ke Midtrans: ' . $e->getMessage(),
            ], 500);
        }
    }

    /**
     * POST /api/super-admin/system-settings/test-tripay
     * Test Tripay credentials by calling Tripay payment channel API.
     */
    public function testTripay()
    {
        $merchantCode = SystemSetting::getVal('tripay_merchant_code') ?? env('TRIPAY_MERCHANT_CODE', '');
        $apiKey       = SystemSetting::getVal('tripay_api_key') ?? env('TRIPAY_API_KEY', '');
        $privateKey   = SystemSetting::getVal('tripay_private_key') ?? env('TRIPAY_PRIVATE_KEY', '');
        $sandboxVal   = SystemSetting::getVal('tripay_sandbox') ?? env('TRIPAY_SANDBOX', '1');
        $sandbox      = ($sandboxVal === '1' || $sandboxVal === 1 || $sandboxVal === true || $sandboxVal === 'true');

        if (empty(trim((string)$apiKey))) {
            return response()->json([
                'success' => false,
                'message' => 'Tripay API Key belum diisi di pengaturan.',
            ], 422);
        }

        $url = $sandbox
            ? 'https://tripay.co.id/api-sandbox/merchant/payment-channel'
            : 'https://tripay.co.id/api/merchant/payment-channel';

        $mode = $sandbox ? 'sandbox' : 'production';

        try {
            $response = \Illuminate\Support\Facades\Http::withHeaders([
                'Authorization' => 'Bearer ' . trim((string)$apiKey),
            ])->get($url);

            if ($response->successful()) {
                $resData = $response->json();
                if (isset($resData['success']) && $resData['success']) {
                    return response()->json([
                        'success'  => true,
                        'message'  => 'Koneksi Tripay berhasil! Kredensial valid.',
                        'mode'     => $mode,
                        'endpoint' => $url,
                    ]);
                }
            }

            $body = $response->json();
            $errorMsg = $body['message'] ?? $response->body();
            return response()->json([
                'success'  => false,
                'message'  => $errorMsg,
                'mode'     => $mode,
                'endpoint' => $url,
            ], 422);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Gagal terhubung ke Tripay: ' . $e->getMessage(),
            ], 500);
        }
    }

    /**
     * POST /api/super-admin/system-settings/popup-image

     */
    public function uploadPopupImage(Request $request)
    {
        $request->validate([
            'image' => 'required|image|mimes:jpeg,jpg,png,webp|max:2048',
        ]);

        $oldImage = SystemSetting::getVal('home_popup_image');
        if ($oldImage && Storage::disk('public')->exists($oldImage)) {
            Storage::disk('public')->delete($oldImage);
        }

        $path = $request->file('image')->store('system', 'public');
        SystemSetting::setVal('home_popup_image', $path);

        return response()->json([
            'message' => 'Gambar popup berhasil diupload.',
            'home_popup_image' => Storage::disk('public')->url($path),
        ]);
    }

    /**
     * GET /api/public/system-settings
     * Public endpoint to load app brand name and logo on login/landing page.
     */
    public function getPublicSettings()
    {
        $appName = SystemSetting::getVal('app_name') ?? env('APP_NAME', 'InKasir');
        $appLogo = SystemSetting::getVal('app_logo');
        $help = SystemSetting::getVal('help_content') ?? $this->getDefaults()['help_content'];
        $privacy = SystemSetting::getVal('privacy_policy_content') ?? $this->getDefaults()['privacy_policy_content'];
        $aboutUs = SystemSetting::getVal('about_us_content') ?? $this->getDefaults()['about_us_content'];
        $contactUs = SystemSetting::getVal('contact_us_content') ?? $this->getDefaults()['contact_us_content'];
        $appVersion = SystemSetting::getVal('app_version') ?? $this->getDefaults()['app_version'];

        $tipsEnabled = SystemSetting::getVal('tips_hari_ini_enabled') ?? '1';
        $tipsText = SystemSetting::getVal('tips_hari_ini_text') ?? "Promo 'Happy Hour' biasanya meningkatkan penjualan kopi hingga 25% di pagi hari.";
        $popupEnabled = SystemSetting::getVal('home_popup_enabled') ?? '0';
        $popupImage = SystemSetting::getVal('home_popup_image');

        return response()->json([
            'app_name'               => $appName,
            'app_logo'               => $appLogo ? Storage::disk('public')->url($appLogo) : null,
            'app_version'            => $appVersion,
            'currency_symbol'        => SystemSetting::getVal('currency_symbol') ?? 'Rp',
            'help_content'           => $help,
            'privacy_policy_content' => $privacy,
            'about_us_content'       => $aboutUs,
            'contact_us_content'     => $contactUs,
            
            // New mobile config keys
            'tips_hari_ini_enabled'  => $tipsEnabled,
            'tips_hari_ini_text'     => $tipsText,
            'home_popup_enabled'     => $popupEnabled,
            'home_popup_image'       => $popupImage ? Storage::disk('public')->url($popupImage) : null,
            'inwhatsapp_url'         => SystemSetting::getVal('inwhatsapp_url') ?? env('INWHATSAPP_URL', 'http://localhost:5001'),
            'inmarketplace_url'      => SystemSetting::getVal('inmarketplace_url') ?? env('INMARKETPLACE_URL', 'http://localhost:5002'),
            'tutorial_inwhatsapp_url'=> SystemSetting::getVal('tutorial_inwhatsapp_url') ?? 'http://localhost:5001/qr',
            'tutorial_duitku_url'    => SystemSetting::getVal('tutorial_duitku_url') ?? 'https://www.duitku.com',
            'whatsapp_gateway'       => SystemSetting::getVal('whatsapp_gateway') ?? 'inwhatsapp',
            'meta_whatsapp_phone_number_id' => SystemSetting::getVal('meta_whatsapp_phone_number_id') ?? '',
            'meta_whatsapp_waba_id'  => SystemSetting::getVal('meta_whatsapp_waba_id') ?? '',
            
            // Support contacts
            'support_whatsapp'       => SystemSetting::getVal('support_whatsapp') ?? '6281234567890',
            'support_email'          => SystemSetting::getVal('support_email') ?? 'support@inkasir.com',

            // Version & Release Management
            'web_version'            => SystemSetting::getVal('web_version') ?? 'v1.0.0',
            'web_release_notes'      => SystemSetting::getVal('web_release_notes') ?? $this->getDefaults()['web_release_notes'],
            'app_release_notes'      => SystemSetting::getVal('app_release_notes') ?? $this->getDefaults()['app_release_notes'],

            // Mobile Force Update
            'mobile_app_version'     => SystemSetting::getVal('mobile_app_version') ?? '1.0.0',
            'mobile_force_update'    => SystemSetting::getVal('mobile_force_update') ?? '0',
            'mobile_playstore_url'   => SystemSetting::getVal('mobile_playstore_url') ?? 'https://play.google.com/store/apps/details?id=com.inkasir',
            'qris_activation_enabled'=> SystemSetting::getVal('qris_activation_enabled') ?? '1',

            // Global PPOB switch
            'ppob_enabled'           => '0',

            // Gateway Enabled Statuses
            'payment_gateway_duitku_enabled'   => SystemSetting::getVal('payment_gateway_duitku_enabled') ?? '1',
            'payment_gateway_xendit_enabled'   => SystemSetting::getVal('payment_gateway_xendit_enabled') ?? '1',
            'payment_gateway_midtrans_enabled' => SystemSetting::getVal('payment_gateway_midtrans_enabled') ?? '0',
            'payment_gateway_tripay_enabled'   => SystemSetting::getVal('payment_gateway_tripay_enabled') ?? '1',
            'payment_gateway_manual_enabled'   => SystemSetting::getVal('payment_gateway_manual_enabled') ?? '1',
            'active_payment_gateway'           => SystemSetting::getVal('active_payment_gateway') ?? 'tripay',
        ]);
    }

    public function checkInwhatsappStatus()
    {
        if (SystemSetting::getVal('whatsapp_gateway', 'inwhatsapp') === 'meta') {
            return response()->json([
                'status' => 'connected',
                'gateway_type' => 'meta',
                'server_active' => true,
                'queue_length' => 0,
                'qr_available' => false,
                'message' => 'Terhubung dengan Meta API Resmi.'
            ]);
        }

        $inwhatsappUrl = SystemSetting::getVal('inwhatsapp_url') ?? env('INWHATSAPP_URL', 'http://localhost:5001');
        
        try {
            $response = \Illuminate\Support\Facades\Http::get(rtrim($inwhatsappUrl, '/') . '/status', [
                'sessionId' => 'superadmin',
                'init' => 'true',
            ]);

            if ($response->successful()) {
                $resData = $response->json();
                $status = $resData['status'] ?? 'disconnected';
                
                // If the session is disconnected and has no QR image, force the gateway to initialize it by hitting /qr
                if ($status === 'disconnected' && empty($resData['qr_image'])) {
                    try {
                        \Illuminate\Support\Facades\Http::timeout(3)->get(rtrim($inwhatsappUrl, '/') . '/qr', [
                            'sessionId' => 'superadmin',
                        ]);
                        // Query status again to fetch the newly generated QR Code
                        $response = \Illuminate\Support\Facades\Http::get(rtrim($inwhatsappUrl, '/') . '/status', [
                            'sessionId' => 'superadmin',
                        ]);
                        if ($response->successful()) {
                            $resData = $response->json();
                            $status = $resData['status'] ?? 'disconnected';
                        }
                    } catch (\Exception $ex) {
                        // ignore
                    }
                }

                return response()->json([
                    'status' => $status,
                    'gateway_type' => 'inwhatsapp',
                    'server_active' => true,
                    'queue_length' => $resData['queue_length'] ?? 0,
                    'qr_available' => $resData['qr_available'] ?? false,
                    'qr_image' => $resData['qr_image'] ?? null,
                    'message' => $status === 'connected' ? 'Terhubung dengan InWhatsApp Sistem.' : 'InWhatsApp Sistem belum terhubung.'
                ]);
            }

            return response()->json([
                'status' => 'disconnected',
                'server_active' => false,
                'message' => 'Gagal menghubungi server InWhatsApp.'
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'status' => 'disconnected',
                'server_active' => false,
                'message' => 'Error: ' . $e->getMessage()
            ]);
        }
    }

    public function logoutInwhatsapp()
    {
        if (SystemSetting::getVal('whatsapp_gateway', 'inwhatsapp') === 'meta') {
            return response()->json(['message' => 'Berhasil memutuskan sesi WhatsApp Meta API.']);
        }

        $inwhatsappUrl = SystemSetting::getVal('inwhatsapp_url') ?? env('INWHATSAPP_URL', 'http://localhost:5001');
        $inwhatsappApiKey = SystemSetting::getVal('inwhatsapp_api_key') ?? env('INWHATSAPP_API_KEY', 'inwhatsapp_secret');

        try {
            $url = rtrim($inwhatsappUrl, '/') . '/api/logout?apiKey=' . urlencode($inwhatsappApiKey) . '&sessionId=superadmin';
            $response = \Illuminate\Support\Facades\Http::post($url);

            if ($response->successful()) {
                return response()->json(['message' => 'Berhasil logout sesi WhatsApp Sistem.']);
            }
            return response()->json(['message' => 'Gagal logout sesi WhatsApp Sistem: ' . $response->body()], 422);
        } catch (\Exception $e) {
            return response()->json(['message' => 'Error: ' . $e->getMessage()], 500);
        }
    }

    public function testWhatsapp(Request $request)
    {
        $request->validate([
            'phone' => 'required|string|max:50',
            'message' => 'nullable|string',
            'mode' => 'nullable|string|in:text,template',
        ]);

        $phone = $request->phone;
        // Normalize phone number
        $phone = preg_replace('/[^0-9]/', '', $phone);
        if (str_starts_with($phone, '0')) {
            $phone = '62' . substr($phone, 1);
        } elseif (str_starts_with($phone, '8')) {
            $phone = '62' . $phone;
        }

        $mode = $request->input('mode', 'text');
        $gateway = SystemSetting::getVal('whatsapp_gateway', 'inwhatsapp');

        try {
            $whatsappService = app(\App\Services\WhatsappService::class);
            
            if ($gateway === 'meta' && $mode === 'template') {
                // Meta sandbox template test
                $sent = $whatsappService->sendMessage(
                    $phone,
                    'hello_world', // default Meta template name
                    'template',
                    'en_US', // language code
                    'superadmin'
                );
                $msgText = 'Template "hello_world"';
            } else {
                // Free text test
                $message = $request->message ?: "Halo! Ini adalah pesan uji coba dari sistem WhatsApp Gateway POS-NEW-2026. Jika Anda menerima pesan ini, konfigurasi WhatsApp Anda telah bekerja dengan benar! ✅";
                $sent = $whatsappService->sendMessage(
                    $phone,
                    $message,
                    'text',
                    null,
                    'superadmin'
                );
                $msgText = 'Pesan teks bebas';
            }

            if ($sent) {
                return response()->json([
                    'success' => true,
                    'message' => "{$msgText} berhasil dikirim ke nomor {$phone}",
                ]);
            }

            $lastError = $whatsappService->getLastError() ?: 'Periksa log server / kredensial gateway.';
            return response()->json([
                'success' => false,
                'message' => 'Gagal mengirim pesan uji coba: ' . $lastError,
            ], 422);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Terjadi kesalahan: ' . $e->getMessage(),
            ], 500);
        }
    }

    /**
     * GET /api/webhook/whatsapp
     * Verifikasi WABA webhook Callback dari Meta dashboard
     */
    public function verifyWhatsappWebhook(Request $request)
    {
        $hubMode = $request->query('hub_mode') 
            ?? $request->query('hub.mode') 
            ?? ($request->input('hub')['mode'] ?? null);

        $hubVerifyToken = $request->query('hub_verify_token') 
            ?? $request->query('hub.verify_token') 
            ?? ($request->input('hub')['verify_token'] ?? null);

        $hubChallenge = $request->query('hub_challenge') 
            ?? $request->query('hub.challenge') 
            ?? ($request->input('hub')['challenge'] ?? null);

        $expectedToken = SystemSetting::getVal('meta_whatsapp_verify_token');
        if (empty($expectedToken)) {
            $expectedToken = env('META_WHATSAPP_VERIFY_TOKEN', 'inkasir_waba_secret');
        }

        Log::info('WABA Webhook Verification Attempt', [
            'query' => $request->query(),
            'hub_mode' => $hubMode,
            'received_token' => $hubVerifyToken,
            'expected_token' => $expectedToken,
            'challenge' => $hubChallenge
        ]);

        if ($hubMode === 'subscribe' && $hubVerifyToken === $expectedToken) {
            return response($hubChallenge, 200)->header('Content-Type', 'text/plain');
        }

        Log::warning('WABA Webhook Verification Failed', [
            'mode' => $hubMode,
            'received_token' => $hubVerifyToken,
            'expected_token' => $expectedToken
        ]);

        return response('Forbidden', 403);
    }

    /**
     * POST /api/webhook/whatsapp
     * Menerima payload callback event/updates dari Meta
     */
    public function handleWhatsappWebhook(Request $request)
    {
        Log::info('WABA Webhook Received Payload: ', $request->all());

        // Di sini Anda dapat menambahkan logika pengolahan status pengiriman WABA/pesan masuk jika diperlukan.

        return response()->json(['status' => 'success']);
    }

    /**
     * POST /super-admin/system-settings/cleanup/execute
     * Reset/Clean up selected database categories.
     */
    public function executeCleanup(Request $request)
    {
        $request->validate([
            'categories' => 'required|array',
            'categories.*' => 'string|in:tenants-users,products,transactions,licenses,ppob',
        ]);

        $selectedCategories = $request->input('categories', []);

        try {
            DB::transaction(function () use ($selectedCategories) {
                Schema::disableForeignKeyConstraints();

                // 1. Tenants & Users
                if (in_array('tenants-users', $selectedCategories)) {
                    // Get all superadmin users
                    $superadminUserIds = User::role('super_admin')->pluck('id')->toArray();
                    if (empty($superadminUserIds)) {
                        $superadminUserIds = User::where('email', 'like', '%admin%')->pluck('id')->toArray();
                    }
                    User::whereNotIn('id', $superadminUserIds)->delete();
                    Tenant::query()->delete();

                    $tables = [
                        'branches', 'employees', 'attendances', 'payrolls', 'leave_requests', 
                        'members', 'member_otps', 'member_points', 'member_point_configs', 'member_tiers',
                        'tenant_modules', 'job_positions', 'sales_profiles'
                    ];
                    foreach ($tables as $table) {
                        if (Schema::hasTable($table)) {
                            DB::table($table)->truncate();
                        }
                    }
                }

                // 2. Katalog Produk & Stok
                if (in_array('products', $selectedCategories)) {
                    $tables = [
                        'categories', 'units', 'products', 'product_variants', 'stocks', 
                        'stock_mutations', 'stock_opnames', 'stock_opname_items', 'stock_batches', 'suppliers'
                    ];
                    foreach ($tables as $table) {
                        if (Schema::hasTable($table)) {
                            DB::table($table)->truncate();
                        }
                    }
                }

                // 3. Log Transaksi Penjualan / POS
                if (in_array('transactions', $selectedCategories)) {
                    $tables = [
                        'transactions', 'transaction_items', 'transaction_payments', 'cash_registers',
                        'debts', 'debt_payments', 'purchase_orders', 'purchase_order_items'
                    ];
                    foreach ($tables as $table) {
                        if (Schema::hasTable($table)) {
                            DB::table($table)->truncate();
                        }
                    }
                }

                // 4. Transaksi Lisensi & Keuangan Superadmin
                if (in_array('licenses', $selectedCategories)) {
                    $tables = [
                        'tenant_subscriptions', 'tenant_qris_requests', 'tenant_qris_withdrawals', 
                        'sales_commissions', 'sales_withdrawals'
                    ];
                    foreach ($tables as $table) {
                        if (Schema::hasTable($table)) {
                            DB::table($table)->truncate();
                        }
                    }
                }

                // 5. Transaksi & Topup PPOB
                if (in_array('ppob', $selectedCategories)) {
                    $tables = [
                        'ppob_topups', 'ppob_transactions', 'tenant_ppob_mutations'
                    ];
                    foreach ($tables as $table) {
                        if (Schema::hasTable($table)) {
                            DB::table($table)->truncate();
                        }
                    }
                }

                Schema::enableForeignKeyConstraints();
            });

            return response()->json([
                'success' => true,
                'message' => 'Kategori data yang dipilih berhasil dibersihkan dari sistem!'
            ]);
        } catch (\Exception $e) {
            Log::error('Execute Cleanup Failed: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Terjadi kesalahan saat membersihkan data: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * POST /super-admin/system-settings/cleanup/delete-selected-tenants
     * Delete selected tenants and their users & data.
     */
    public function deleteSelectedTenants(Request $request)
    {
        $request->validate([
            'ids' => 'required|array',
            'ids.*' => 'integer'
        ]);

        $ids = $request->input('ids');

        try {
            DB::transaction(function () use ($ids) {
                Schema::disableForeignKeyConstraints();

                // Delete users first
                User::whereIn('tenant_id', $ids)->delete();

                // Delete tenants (force delete soft deleted ones)
                Tenant::whereIn('id', $ids)->forceDelete();

                // Delete branches, employees, products, transactions, subs
                DB::table('branches')->whereIn('tenant_id', $ids)->delete();
                DB::table('employees')->whereIn('tenant_id', $ids)->delete();
                DB::table('products')->whereIn('tenant_id', $ids)->delete();
                DB::table('transactions')->whereIn('tenant_id', $ids)->delete();
                DB::table('tenant_subscriptions')->whereIn('tenant_id', $ids)->delete();
                DB::table('tenant_qris_requests')->whereIn('tenant_id', $ids)->delete();
                DB::table('tenant_qris_withdrawals')->whereIn('tenant_id', $ids)->delete();
                DB::table('tenant_modules')->whereIn('tenant_id', $ids)->delete();
                DB::table('tenant_ppob_mutations')->whereIn('tenant_id', $ids)->delete();
                DB::table('sales_commissions')->whereIn('tenant_id', $ids)->delete();

                Schema::enableForeignKeyConstraints();
            });

            return response()->json(['success' => true, 'message' => 'Toko terpilih berhasil dihapus beserta seluruh datanya!']);
        } catch (\Exception $e) {
            return response()->json(['success' => false, 'message' => 'Gagal menghapus toko terpilih: ' . $e->getMessage()], 500);
        }
    }

    /**
     * POST /super-admin/system-settings/cleanup/delete-selected-products
     * Delete selected products.
     */
    public function deleteSelectedProducts(Request $request)
    {
        $request->validate([
            'ids' => 'required|array',
            'ids.*' => 'integer'
        ]);

        $ids = $request->input('ids');

        try {
            DB::transaction(function () use ($ids) {
                Schema::disableForeignKeyConstraints();

                DB::table('products')->whereIn('id', $ids)->delete();
                DB::table('product_variants')->whereIn('product_id', $ids)->delete();
                DB::table('stocks')->whereIn('product_id', $ids)->delete();
                DB::table('stock_mutations')->whereIn('product_id', $ids)->delete();

                Schema::enableForeignKeyConstraints();
            });

            return response()->json(['success' => true, 'message' => 'Produk terpilih berhasil dihapus dari sistem!']);
        } catch (\Exception $e) {
            return response()->json(['success' => false, 'message' => 'Gagal menghapus produk: ' . $e->getMessage()], 500);
        }
    }

    /**
     * POST /super-admin/system-settings/cleanup/delete-selected-licenses
     * Delete selected subscriptions / license transactions.
     */
    public function deleteSelectedLicenses(Request $request)
    {
        $request->validate([
            'ids' => 'required|array',
            'ids.*' => 'integer'
        ]);

        $ids = $request->input('ids');

        try {
            DB::table('tenant_subscriptions')->whereIn('id', $ids)->delete();
            return response()->json(['success' => true, 'message' => 'Transaksi lisensi terpilih berhasil dihapus dari sistem!']);
        } catch (\Exception $e) {
            return response()->json(['success' => false, 'message' => 'Gagal menghapus transaksi lisensi: ' . $e->getMessage()], 500);
        }
    }
}
