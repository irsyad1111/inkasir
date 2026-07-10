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
            ['email' => 'admin@pos-system.id'],
            [
                'name' => 'Toko Demo Utama',
                'slug' => 'toko-demo-utama',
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
        $premiumPlan = \App\Models\SubscriptionPlan::firstOrCreate(
            ['slug' => 'premium'],
            [
                'name' => 'Premium Pro',
                'description' => 'Akses penuh tanpa batas untuk seluruh fitur kasir, manajemen cabang, absensi, dan PPOB.',
                'price_monthly' => 150000,
                'price_yearly' => 1500000,
                'max_branches' => 999,
                'max_users' => 999,
                'max_products' => 99999,
                'has_ppob' => true,
                'has_member' => true,
                'has_employee' => true,
                'has_multi_branch' => true,
                'has_custom_layout' => true,
                'has_wa_notification' => true,
                'has_fnb_features' => true,
                'has_ai_analyst' => true,
                'features' => ['Outlet Tanpa Batas', 'Kasir Tanpa Batas', 'Daftar Produk Tanpa Batas', 'Laporan Keuangan Terpadu', 'Absensi & POS Karyawan', 'Layanan Whatsapp & PPOB', 'Dukungan Prioritas VIP'],
                'is_active' => true,
                'sort_order' => 1,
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
