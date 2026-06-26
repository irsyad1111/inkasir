<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\DB;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        // 1. Seed Roles
        $roles = ['super_admin', 'admin'];
        foreach ($roles as $role) {
            DB::table('roles')->updateOrInsert(
                ['name' => $role],
                ['guard_name' => 'web', 'created_at' => now(), 'updated_at' => now()]
            );
        }

        // 2. Seed Super Admin
        $superAdmin = User::updateOrCreate(
            ['email' => 'superadmin@pos-system.id'],
            [
                'name' => 'Super Administrator',
                'password' => Hash::make('password123'),
                'status' => 'active',
            ]
        );

        // 3. Map Spatie Super Admin Role (Direct DB mapping)
        $roleRecord = DB::table('roles')->where('name', 'super_admin')->first();
        if ($roleRecord) {
            DB::table('model_has_roles')->updateOrInsert(
                [
                    'role_id' => $roleRecord->id,
                    'model_type' => User::class,
                    'model_id' => $superAdmin->id
                ]
            );
        }

        // 4. Seed Default Standalone Subscription Plans
        \App\Models\SubscriptionPlan::updateOrCreate(
            ['slug' => 'starter-trial'],
            [
                'name' => 'Starter Trial',
                'description' => 'Mulai merambah dunia digital dan rasakan kemudahan e-commerce instan tanpa biaya.',
                'price_monthly' => 0.00,
                'price_yearly' => 0.00,
                'max_branches' => 1,
                'max_products' => 100,
                'has_tiktok_shop' => false,
                'has_payment_gateway' => false,
                'has_shipping_rates' => false,
                'has_wa_notification' => false,
                'has_custom_domain' => false,
                'features' => [
                    '1 Outlet / Cabang Utama',
                    'Hingga 100 Produk Aktif',
                    'E-Commerce Storefront Instan',
                    'Metode Pembayaran Demo/Manual',
                    'Sertifikat SSL & Subdomain Standar'
                ],
                'is_active' => true,
                'sort_order' => 1,
                'has_trial' => true,
                'trial_days' => 30,
            ]
        );

        \App\Models\SubscriptionPlan::updateOrCreate(
            ['slug' => 'premium-merchant'],
            [
                'name' => 'Premium Merchant',
                'description' => 'Solusi lengkap dan terintegrasi untuk melipatgandakan omset penjualan digital Anda.',
                'price_monthly' => 50000.00,
                'price_yearly' => 500000.00,
                'max_branches' => 5,
                'max_products' => 10000,
                'has_tiktok_shop' => true,
                'has_payment_gateway' => true,
                'has_shipping_rates' => true,
                'has_wa_notification' => true,
                'has_custom_domain' => false,
                'features' => [
                    'Semua fitur paket Starter',
                    'Produk & Varian Tanpa Batas',
                    'Integrasi Penuh TikTok Shop',
                    'Gateway Pembayaran QRIS & Duitku',
                    'Ongkir Otomatis RajaOngkir',
                    'Statistik Penjualan & Omset Real-time',
                    'Dukungan WhatsApp Notification'
                ],
                'is_active' => true,
                'sort_order' => 2,
                'has_trial' => false,
                'trial_days' => 0,
            ]
        );

        \App\Models\SubscriptionPlan::updateOrCreate(
            ['slug' => 'enterprise-custom'],
            [
                'name' => 'Enterprise Custom',
                'description' => 'Performa maksimal dan branding eksklusif untuk korporasi ritel multi-cabang.',
                'price_monthly' => 200000.00,
                'price_yearly' => 2000000.00,
                'max_branches' => 100,
                'max_products' => 100000,
                'has_tiktok_shop' => true,
                'has_payment_gateway' => true,
                'has_shipping_rates' => true,
                'has_wa_notification' => true,
                'has_custom_domain' => true,
                'features' => [
                    'Semua fitur paket Premium',
                    'Custom Domain Pribadi (contoh.com)',
                    'Custom Layout & Tema Storefront',
                    'Prioritas Server Bandwidth Tinggi',
                    'API Akses Khusus untuk Integrasi',
                    'Dedicated Account Manager 24/7'
                ],
                'is_active' => true,
                'sort_order' => 3,
                'has_trial' => false,
                'trial_days' => 0,
            ]
        );
    }
}
