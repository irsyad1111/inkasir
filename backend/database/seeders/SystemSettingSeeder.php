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

        // 7. Firebase / FCM Credentials (Firebase Service Account JSON)
        $fcmCredentials = '{
  "type": "service_account",
  "project_id": "inkasir-b1592",
  "private_key_id": "e7696dc4f88c40f15868a8fd53c62f2dcb48dfc8",
  "private_key": "-----BEGIN PRIVATE KEY-----\\nMIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQDpvrNEWSWjZw9Y\\njK711qi2gP26sknuXdREx0q/1vXtx5CCA29y8YGmObz8aXpp9ds6Rj0QAWNTcmWo\\n5V/gvuHp93pZwPBXIAI1VKYLVRay+2AvxWgQ3Nd6lgmCSJneip/I+z/mw3KVqSnW\\niYS2IwItSysUhwsJpbAHg5wjB5votPZS/7uKhA5aSL3r5/wwDS4L5Kb4Ks+0Smpf\\n+7Uze444X487ns3L1JFheyhXyWvl4G4+cJHXA1CBqB95HlZLQnfvOhAIsmpE2C/4\\n6+xo5x46opmAJKVHdjWYWeUjj7icFwbmG8qLhWl7uli4BuGPVTnJ1fZaOKQQ4+x6\\nPfoo5cZxAgMBAAECggEABEgtG2gc6nY0i7MpkBk4Zl387+zs0eob/a3PMK4a25oR\\nm5EdqzvRe8KgY7kYsAzcARB49URqPfTJOBeqGslSZQVmo1LnkDgG1FRmdYwPrjQQ\\nzDU8AZ2TELTDjDSBZZhRYqaYIkWDsYpLmPmUUdwYsczYB2BtL0Y+0BdtDn744CGa\\nDyemHa+bi4ZkHnOMTOuFQkjJuDys5SlFkhasEfaQ0Agjv8KqBM9hLR986m6hg2T+\\nouctEyJn4mBd7oZrywXL63JHGPqdoJ+Y4Z0BKNwl7t7SsnoxnKjCN3LVaEGXP4Rx\\nosap4cV1En1uPMpmCNPOzqgiNvb+CXFZiqpGnbiYAQKBgQD8+4RYRSVYy0HfyHGe\\nZB7eEOvqQvM0gWX0OaR5WCjjKw6kU+tuT9nG8qsjYQjZhdmDRhvtlYWPZL89el6k\\n/cid9YIAiwwx9LHzcXuv+5ZmK6Ay3eojmhgzvL93c//CkIC1CpCH7gIfIjs15ZcZ\\nCKT3rgf4A/dh66GwGaMsy8NoAQKBgQDsiHD5ka+98Jg/totiAF8Fe8tpLoQdkpJs\\ngQvje41a7A/VuRZ0IinWmZWLkjdQfnAP3i7S97reTkJ36GrWe+AHecN1iO6MzyKf\\nsOWMq/C2/Q51+cwjpV803qT5ahob2C8D95msUB3kLpwFSDFDZMctxAS3G/wXJyKn\\nata9o3TecQKBgQC5y+9S9NWM9RqYRBpN/bI93aemES2VLkO2rm8BP6In1QOX5JpQ\\nFg0XdDoEbcuWFhu9scvpHZtNyOw7Npg0DL8+Y4Tq6TQ3rELVTE9O3DOFLh0lvp2r\\nMAz+Um08SdFZD8+3Jt8nNcIRI47g8pGaLSMbVJE9sYwKOogxUWLqD2ygAQKBgFSv\\nZQN1jZ5LjbcB/FVSHLMx51n5NYQA/juq2D7R9YIgEmtKoSdjM+eJhWk7KGLBYg3M\\nVqdh2p3NFy8nH1k7cLI8fiaOqBnx70uNYiJDTSO25n6GuPfqNXQQYrCJtF9Tv0GE\\nXJi89nbD2Uhq2HhwlH9mNun4MwF3GYknT0sGQsmBAoGAYfRMXUOzqNWjIFzE6q/G\\nyexyMFeo5h7VI/vWbELA7o7Zn2UpSV841pfBqhEA5+izxvn1kT5bBr/qPLaiD1b5\\nqCOhtq22cIg/i+U48E3FcZ1jsaKdWjhJ4i0VgNbpvPmnE3Lprk9U6DCzsc+/TPFL\\nI7jAxZPhPHbSLM7igGJ3Lxo=\\n-----END PRIVATE KEY-----\\n",
  "client_email": "firebase-adminsdk-fbsvc@inkasir-b1592.iam.gserviceaccount.com",
  "client_id": "101968037961577359981",
  "auth_uri": "https://accounts.google.com/o/oauth2/auth",
  "token_uri": "https://oauth2.googleapis.com/token",
  "auth_provider_x509_cert_url": "https://www.googleapis.com/oauth2/v1/certs",
  "client_x509_cert_url": "https://www.googleapis.com/robot/v1/metadata/x509/firebase-adminsdk-fbsvc%40inkasir-b1592.iam.gserviceaccount.com",
  "universe_domain": "googleapis.com"
}';
        SystemSetting::setVal('firebase_credentials', $fcmCredentials);

        // 8. Xendit XenPlatform Settings
        SystemSetting::setVal('xendit_api_key', 'xnd_development_dummy_key_123456');
        SystemSetting::setVal('xendit_webhook_token', 'xendit_webhook_secret_token_123');
        SystemSetting::setVal('xendit_sandbox_mode', '1');
        SystemSetting::setVal('xendit_platform_fee_percent', '2');
        SystemSetting::setVal('xendit_master_account_id', '');
    }
}
