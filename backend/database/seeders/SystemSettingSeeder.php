<?php

namespace Database\Seeders;

use App\Models\SystemSetting;
use Illuminate\Database\Seeder;

class SystemSettingSeeder extends Seeder
{
    public function run(): void
    {
        // 1. App Name
        SystemSetting::setVal('app_name', 'InKasir');

        // 2. CS Support Contacts
        SystemSetting::setVal('support_whatsapp', '6285706396393');
        SystemSetting::setVal('support_email', 'support@inkasir.com');

        // 3. About Us Content (Markdown)
        $aboutUsContent = "### TENTANG KAMI\n\n" .
            "**InKasir** adalah platform Point of Sale (POS) digital revolusioner terintegrasi yang dirancang untuk mempercepat digitalisasi operasional bisnis di Indonesia. Kami berdedikasi untuk memberikan solusi manajemen kasir modern, pemantauan stok real-time, pengelolaan karyawan, absensi berbasis lokasi, hingga integrasi marketplace yang andal dan mudah digunakan.\n\n" .
            "Dikembangkan oleh **PT Angkasa Teknologi Nusantara**, kami berkomitmen menghadirkan ekosistem teknologi ritel kelas dunia yang dapat diakses oleh usaha mikro, kecil, menengah (UMKM) hingga skala korporasi (Enterprise).\n\n" .
            "**Visi Kami:**\n" .
            "Menjadi roda penggerak utama digitalisasi ekonomi retail nasional dengan menghadirkan solusi POS yang cerdas, efisien, dan berkelanjutan.\n\n" .
            "**Hubungi Kantor Pusat Kami:**\n" .
            "• **Pengembang:** PT Angkasa Teknologi Nusantara\n" .
            "• **Alamat Kantor:** Padenganploso, Pucuk, Lamongan, Jawa Timur\n" .
            "• **Hotline WhatsApp:** +62 857-0639-6393\n" .
            "• **Email Layanan:** support@inkasir.com\n" .
            "• **Jam Operasional:** 08:00 - 22:00 WIB";
        
        SystemSetting::setVal('about_us_content', $aboutUsContent);

        // 4. Contact Us Content (Markdown)
        $contactUsContent = "### HUBUNGI KAMI\n\n" .
            "Tim Dukungan Pelanggan InKasir siap membantu operasional bisnis Anda kapan saja. Silakan hubungi kami melalui saluran resmi berikut:\n\n" .
            "- **Layanan WhatsApp:** [+62 857-0639-6393](https://wa.me/6285706396393)\n" .
            "- **Email Layanan:** support@inkasir.com\n" .
            "- **Pengembang:** PT Angkasa Teknologi Nusantara\n" .
            "- **Kantor Layanan:** Padenganploso, Pucuk, Lamongan, Jawa Timur\n\n" .
            "**Jam Layanan Pelanggan:**\n" .
            "Senin - Minggu (08:00 - 22:00 WIB)";

        SystemSetting::setVal('contact_us_content', $contactUsContent);

        // 5. Help & FAQ Content (Markdown)
        $helpContent = "### BANTUAN & FAQ INKASIR POS\n\n" .
            "Selamat datang di portal bantuan InKasir POS!\n\n" .
            "**1. Bagaimana Cara Memulai Penjualan?**\n" .
            "Buka Menu POS (Kasir), pilih cabang, buka sesi kasir dengan mengisi saldo awal, lalu pilih produk untuk checkout.\n\n" .
            "**2. Bagaimana Mengintegrasikan Printer Bluetooth?**\n" .
            "Aktifkan Bluetooth di handphone Anda, buka pengaturan printer di aplikasi mobile, dan pasangkan perangkat thermal printer Anda.\n\n" .
            "**3. Layanan Dukungan Pelanggan (Customer Support):**\n" .
            "WhatsApp Support: +62 857-0639-6393\n" .
            "Email: support@inkasir.com";

        SystemSetting::setVal('help_content', $helpContent);

        // 6. Privacy Policy Content (Markdown)
        $privacyPolicyContent = "### KEBIJAKAN PRIVASI INKASIR POS\n\n" .
            "*Terakhir Diperbarui: 29 Mei 2026*\n\n" .
            "Kebijakan Privasi ini menjelaskan bagaimana InKasir POS mengumpulkan, menggunakan, dan melindungi informasi pribadi serta data transaksi toko Anda.\n\n" .
            "**1. Pengumpulan Informasi**\n" .
            "Kami mengumpulkan informasi pendaftaran akun (nama, email, nomor telepon) dan data transaksi internal guna kelancaran pembukuan dan analisis bisnis.\n\n" .
            "**2. Perlindungan Data**\n" .
            "Seluruh data transaksi dan informasi dienkripsi menggunakan sistem keamanan SSL modern dan tidak akan pernah dibagikan kepada pihak ketiga manapun.\n\n" .
            "**3. Hak Pengguna**\n" .
            "Anda memiliki hak penuh untuk mengunduh rekap data, mengubah informasi toko, dan menghapus akun jika sudah tidak berlangganan.";

        SystemSetting::setVal('privacy_policy_content', $privacyPolicyContent);

        // 7. Firebase / FCM Credentials (google-services.json style config)
        $fcmCredentials = '{
  "project_info": {
    "project_number": "279143680563",
    "project_id": "inkasir-b1592",
    "storage_bucket": "inkasir-b1592.firebasestorage.app"
  },
  "client": [
    {
      "client_info": {
        "mobilesdk_app_id": "1:279143680563:android:47d4a06a883c175c233146",
        "android_client_info": {
          "package_name": "com.inkasir"
        }
      },
      "oauth_client": [],
      "api_key": [
        {
          "current_key": "AIzaSyBUiBi8tzRXFqziG-u8OidS2GRSK3YMlUo"
        }
      ],
      "services": {
        "appinvite_service": {
          "other_platform_oauth_client": []
        }
      }
    }
  ],
  "configuration_version": "1"
}';
        SystemSetting::setVal('firebase_credentials', $fcmCredentials);
    }
}
