<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Role;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // Buat Roles
        $roles = ['super_admin', 'admin', 'sales'];
        foreach ($roles as $role) {
            Role::firstOrCreate(['name' => $role, 'guard_name' => 'web']);
        }

        // Buat Tenant Default
        $tenant = \App\Models\Tenant::firstOrCreate(
            ['slug' => 'toko-demo-utama'],
            [
                'name' => 'Toko Demo Utama',
                'email' => 'admin@pos-system.id',
                'phone' => '081234567890',
                'status' => 'active',
            ]
        );

        // Buat Cabang Utama
        $branch = \App\Models\Branch::firstOrCreate(
            ['tenant_id' => $tenant->id, 'code' => 'MAIN'],
            [
                'name' => 'Cabang Utama',
                'is_main' => true,
                'is_active' => true,
            ]
        );

        // Buat Super Admin
        $superAdmin = User::firstOrCreate(
            ['email' => 'superadmin@pos-system.id'],
            [
                'name' => 'Super Administrator',
                'password' => bcrypt('password123'),
                'status' => 'active',
                'tenant_id' => $tenant->id,
                'branch_id' => $branch->id,
            ]
        );
        $superAdmin->assignRole('super_admin');

        // Seed Subscription Plans
        // 1. Starter (InKasir Free)
        $starterPlan = \App\Models\SubscriptionPlan::updateOrCreate(
            ['slug' => 'starter'],
            [
                'name' => 'InKasir Free',
                'description' => 'Paket dasar gratis selamanya untuk UMKM pemula.',
                'price_monthly' => 0,
                'price_yearly' => 0,
                'max_branches' => 1,
                'max_users' => 1,
                'max_products' => 1000,
                'has_ppob' => false,
                'has_member' => false,
                'has_employee' => false,
                'has_attendance' => false,
                'has_multi_branch' => false,
                'has_custom_layout' => false,
                'has_wa_notification' => false,
                'has_fnb_features' => false,
                'has_ai_analyst' => false,
                'has_cash_reconciliation' => false,
                'has_report_sales' => false,
                'has_report_po' => false,
                'has_report_loyalty' => false,
                'has_report_finance' => false,
                'has_manual_transaction' => false,
                'has_kasbon' => false,
                'has_personal_finance' => false,
                'features' => ['Transaksi POS Dasar', 'QRIS Dinamis', 'Laporan Penjualan Dasar'],
                'is_active' => true,
                'sort_order' => 1,
            ]
        );

        // 2. Lite (InKasir Lite)
        $litePlan = \App\Models\SubscriptionPlan::updateOrCreate(
            ['slug' => 'lite'],
            [
                'name' => 'InKasir Lite',
                'description' => 'Paket ideal untuk toko mandiri dengan kapasitas barang menengah.',
                'price_monthly' => 49000,
                'price_yearly' => 490000,
                'max_branches' => 1,
                'max_users' => 6,
                'max_products' => 10000,
                'has_ppob' => true,
                'has_member' => true,
                'has_employee' => false,
                'has_attendance' => false,
                'has_multi_branch' => false,
                'has_custom_layout' => true,
                'has_wa_notification' => false,
                'has_fnb_features' => true,
                'has_ai_analyst' => false,
                'has_cash_reconciliation' => true,
                'has_report_sales' => true,
                'has_report_po' => true,
                'has_report_loyalty' => true,
                'has_report_finance' => true,
                'has_manual_transaction' => true,
                'has_kasbon' => true,
                'has_personal_finance' => false,
                'features' => ['Bebas Kustomisasi Struk', 'Laporan Keuangan Lengkap', 'Manajemen Meja & QRIS', 'Layanan PPOB & Pulsa'],
                'is_active' => true,
                'sort_order' => 2,
            ]
        );

        // 3. Premium Pro (InKasir Premium Pro)
        $premiumPlan = \App\Models\SubscriptionPlan::updateOrCreate(
            ['slug' => 'premium'],
            [
                'name' => 'InKasir Premium Pro',
                'description' => 'Akses penuh tanpa batas untuk seluruh fitur kasir, cabang, absensi, gaji, dan analisis AI.',
                'price_monthly' => 149000,
                'price_yearly' => 1490000,
                'max_branches' => 999,
                'max_users' => 999,
                'max_products' => 99999,
                'has_ppob' => true,
                'has_member' => true,
                'has_employee' => true,
                'has_attendance' => true,
                'has_multi_branch' => true,
                'has_custom_layout' => true,
                'has_wa_notification' => true,
                'has_fnb_features' => true,
                'has_ai_analyst' => true,
                'has_cash_reconciliation' => true,
                'has_report_sales' => true,
                'has_report_po' => true,
                'has_report_loyalty' => true,
                'has_report_finance' => true,
                'has_manual_transaction' => true,
                'has_kasbon' => true,
                'has_personal_finance' => true,
                'features' => ['Kirim Struk via WhatsApp', 'Absensi Selfie GPS Karyawan', 'Payroll & Slip Gaji', 'Rekomendasi Bisnis AI (AI Analyst)', 'Dukungan Prioritas VIP'],
                'is_active' => true,
                'sort_order' => 3,
            ]
        );

        // Seed Active Subscription for the Default Tenant (10 years)
        \App\Models\TenantSubscription::firstOrCreate(
            [
                'tenant_id' => $tenant->id,
                'plan_id' => $premiumPlan->id,
                'status' => 'active',
            ],
            [
                'billing_cycle' => 'yearly',
                'amount' => 1500000,
                'discount_amount' => 0,
                'final_amount' => 1500000,
                'start_date' => now(),
                'end_date' => now()->addYears(10),
                'payment_status' => 'paid',
                'payment_ref' => 'SEED-MAIN-SUB',
            ]
        );

        // Jalankan System Setting Seeder
        $this->call(SystemSettingSeeder::class);
    }
}
