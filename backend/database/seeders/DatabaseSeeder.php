<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Role;
use Spatie\Permission\Models\Permission;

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
            ['email' => 'store@pos-system.id'],
            [
                'name' => 'Toko Demo Utama',
                'slug' => 'toko-demo-utama',
                'phone' => '081234567890',
                'status' => 'active',
            ]
        );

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

        // Buat Admin Toko (Owner Toko)
        $storeAdmin = User::firstOrCreate(
            ['email' => 'admin@pos-system.id'],
            [
                'name' => 'Admin Toko Demo',
                'password' => bcrypt('password123'),
                'status' => 'active',
                'tenant_id' => $tenant->id,
                'branch_id' => $branch->id,
            ]
        );
        $storeAdmin->assignRole('admin');

        // Buat Karyawan Kasir
        $cashierUser = User::firstOrCreate(
            ['email' => 'kasir@pos-system.id'],
            [
                'name' => 'Kasir Toko Demo',
                'password' => bcrypt('password123'),
                'pin' => '123456',
                'status' => 'active',
                'tenant_id' => $tenant->id,
                'branch_id' => $branch->id,
            ]
        );

        \App\Models\Employee::firstOrCreate(
            ['user_id' => $cashierUser->id],
            [
                'tenant_id' => $tenant->id,
                'branch_id' => $branch->id,
                'employee_code' => 'EMP000001',
                'name' => 'Kasir Toko Demo',
                'join_date' => now(),
                'employment_type' => 'permanent',
                'salary_type' => 'monthly',
                'base_salary' => 3000000,
                'is_active' => true,
            ]
        );

        // Seed Subscription Plans
        \App\Models\SubscriptionPlan::firstOrCreate(
            ['slug' => 'starter'],
            [
                'name' => 'Starter',
                'description' => 'Solusi kasir dasar untuk merintis usaha Anda gratis selama 30 hari.',
                'price_monthly' => 0,
                'price_yearly' => 0,
                'max_branches' => 1,
                'max_users' => 2,
                'max_products' => 100,
                'has_ppob' => false,
                'has_member' => false,
                'has_employee' => false,
                'has_multi_branch' => false,
                'has_custom_layout' => false,
                'has_wa_notification' => false,
                'has_fnb_features' => false,
                'has_ai_analyst' => false,
                'features' => ['1 Outlet / Cabang', '2 Karyawan / Kasir', '100 Daftar Produk', 'Laporan Penjualan Dasar', 'Struk Thermal & Whatsapp', 'Dukungan Komunitas'],
                'is_active' => true,
                'sort_order' => 0,
            ]
        );

        \App\Models\SubscriptionPlan::firstOrCreate(
            ['slug' => 'premium'],
            [
                'name' => 'Premium',
                'description' => 'Pilihan terpopuler dengan fitur lengkap untuk melipatgandakan omset outlet bisnis.',
                'price_monthly' => 199000,
                'price_yearly' => 1990000,
                'max_branches' => 5,
                'max_users' => 10,
                'max_products' => 5000,
                'has_ppob' => true,
                'has_member' => true,
                'has_employee' => true,
                'has_multi_branch' => true,
                'has_custom_layout' => true,
                'has_wa_notification' => true,
                'has_fnb_features' => true,
                'has_ai_analyst' => false,
                'features' => ['5 Outlet / Cabang', '10 Karyawan / Kasir', '5.000 Daftar Produk', 'Grafik Analisis Omset Lengkap', 'Integrasi QRIS & Tripay', 'Manajemen Pelanggan & Point', 'Manajemen Promo & Diskon', 'Dukungan Prioritas WA'],
                'is_active' => true,
                'sort_order' => 1,
            ]
        );

        \App\Models\SubscriptionPlan::firstOrCreate(
            ['slug' => 'enterprise'],
            [
                'name' => 'Enterprise',
                'description' => 'Kendali penuh tanpa batas dengan performa maksimal untuk korporasi ritel multi-cabang.',
                'price_monthly' => 499000,
                'price_yearly' => 4990000,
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
                'features' => ['Outlet Tak Terbatas', 'Kasir Tak Terbatas', 'Daftar Produk Tanpa Batas', 'Dashboard Multi-Cabang Penuh', 'Koneksi Timbangan & Barcode', 'Integrasi PPOB & Pulsa', 'Custom Domain / Subdomain', 'Dukungan Teknis VIP 24/7'],
                'is_active' => true,
                'sort_order' => 2,
            ]
        );

        // ===================================================
        // SEED DYNAMIC HIGH-FIDELITY REAL BUSINESS DATABASE
        // ===================================================
        
        // 1. Categories
        $catBeverages = \App\Models\Category::firstOrCreate(
            ['tenant_id' => $tenant->id, 'name' => 'Minuman', 'slug' => 'minuman']
        );
        $catFoods = \App\Models\Category::firstOrCreate(
            ['tenant_id' => $tenant->id, 'name' => 'Makanan', 'slug' => 'makanan']
        );
        
        // 2. Products
        $p1 = \App\Models\Product::firstOrCreate(
            ['tenant_id' => $tenant->id, 'sku' => 'SKU-KAP-002'],
            [
                'category_id' => $catBeverages->id,
                'name' => 'Kopi Susu Gula Aren',
                'barcode' => '8991234560021',
                'base_price' => 6000,
                'sell_price' => 15000,
                'is_active' => true,
                'track_stock' => true,
            ]
        );
        
        $p2 = \App\Models\Product::firstOrCreate(
            ['tenant_id' => $tenant->id, 'sku' => 'SKU-ROB-015'],
            [
                'category_id' => $catFoods->id,
                'name' => 'Roti Bakar Coklat',
                'barcode' => '8991234560151',
                'base_price' => 8000,
                'sell_price' => 18000,
                'is_active' => true,
                'track_stock' => true,
            ]
        );
        
        $p3 = \App\Models\Product::firstOrCreate(
            ['tenant_id' => $tenant->id, 'sku' => 'SKU-BAH-088'],
            [
                'category_id' => $catBeverages->id,
                'name' => 'Susu UHT Full Cream 1L',
                'barcode' => '8991234560885',
                'base_price' => 15000,
                'sell_price' => 22000,
                'is_active' => true,
                'track_stock' => true,
            ]
        );

        $p4 = \App\Models\Product::firstOrCreate(
            ['tenant_id' => $tenant->id, 'sku' => 'SKU-LAT-009'],
            [
                'category_id' => $catBeverages->id,
                'name' => 'Vanilla Latte',
                'barcode' => '8991234560090',
                'base_price' => 9000,
                'sell_price' => 20000,
                'is_active' => true,
                'track_stock' => true,
            ]
        );

        // 3. Stocks (Low Stock Alerts & Normal Stock)
        \App\Models\Stock::updateOrCreate(
            ['product_id' => $p1->id, 'branch_id' => $branch->id],
            ['quantity' => 2, 'min_stock' => 10]
        );
        
        \App\Models\Stock::updateOrCreate(
            ['product_id' => $p2->id, 'branch_id' => $branch->id],
            ['quantity' => 1, 'min_stock' => 5]
        );
        
        \App\Models\Stock::updateOrCreate(
            ['product_id' => $p3->id, 'branch_id' => $branch->id],
            ['quantity' => 4, 'min_stock' => 12]
        );

        \App\Models\Stock::updateOrCreate(
            ['product_id' => $p4->id, 'branch_id' => $branch->id],
            ['quantity' => 25, 'min_stock' => 5]
        );

        // 4. Members
        $m1 = \App\Models\Member::firstOrCreate(
            ['tenant_id' => $tenant->id, 'phone' => '6281122334455'],
            [
                'name' => 'Aditya Wijaya',
                'email' => 'aditya@gmail.com',
                'member_code' => 'MBR0001',
                'joined_at' => now()->subMonths(3),
                'total_points' => 1250,
                'total_spent' => 4500000,
                'total_transactions' => 28,
                'tier' => 'Gold Member',
            ]
        );

        $m2 = \App\Models\Member::firstOrCreate(
            ['tenant_id' => $tenant->id, 'phone' => '6285566778899'],
            [
                'name' => 'Clara Clarissa',
                'email' => 'clara@gmail.com',
                'member_code' => 'MBR0002',
                'joined_at' => now()->subMonths(2),
                'total_points' => 620,
                'total_spent' => 2100000,
                'total_transactions' => 14,
                'tier' => 'Silver Member',
            ]
        );

        $m3 = \App\Models\Member::firstOrCreate(
            ['tenant_id' => $tenant->id, 'phone' => '6287788990011'],
            [
                'name' => 'Dewi Lestari',
                'email' => 'dewi@gmail.com',
                'member_code' => 'MBR0003',
                'joined_at' => now()->subMonth(),
                'total_points' => 180,
                'total_spent' => 650000,
                'total_transactions' => 5,
                'tier' => 'Bronze Member',
            ]
        );

        // 5. Rich Sales Transactions (Over past 7 days)
        // Delete existing transactions to prevent seeding overlaps
        \App\Models\Transaction::where('tenant_id', $tenant->id)->delete();

        $dailySales = [
            '2026-05-20' => [['qty1' => 3, 'qty2' => 2, 'm' => $m1], ['qty1' => 1, 'qty2' => 4, 'm' => $m2]],
            '2026-05-21' => [['qty1' => 5, 'qty2' => 1, 'm' => $m3], ['qty1' => 2, 'qty2' => 3, 'm' => null]],
            '2026-05-22' => [['qty1' => 2, 'qty2' => 2, 'm' => $m1], ['qty1' => 4, 'qty2' => 2, 'm' => $m2]],
            '2026-05-23' => [['qty1' => 6, 'qty2' => 3, 'm' => null], ['qty1' => 3, 'qty2' => 3, 'm' => $m3]],
            '2026-05-24' => [['qty1' => 8, 'qty2' => 4, 'm' => $m1], ['qty1' => 5, 'qty2' => 5, 'm' => $m2]],
            '2026-05-25' => [['qty1' => 10, 'qty2' => 5, 'm' => null], ['qty1' => 4, 'qty2' => 4, 'm' => $m3]],
            '2026-05-26' => [['qty1' => 7, 'qty2' => 3, 'm' => $m1], ['qty1' => 5, 'qty2' => 2, 'm' => $m2]],
        ];

        foreach ($dailySales as $date => $txs) {
            foreach ($txs as $index => $txInfo) {
                $q1 = $txInfo['qty1'];
                $q2 = $txInfo['qty2'];
                $member = $txInfo['m'];

                $subtotal = ($p1->sell_price * $q1) + ($p4->sell_price * $q2);
                $discount = $member ? 5000 : 0;
                $total = $subtotal - $discount;

                $createdAt = \Illuminate\Support\Carbon::parse($date)->addHours(10 + $index * 3);

                $transaction = \App\Models\Transaction::create([
                    'tenant_id' => $tenant->id,
                    'branch_id' => $branch->id,
                    'user_id' => $storeAdmin->id,
                    'member_id' => $member?->id,
                    'transaction_code' => 'TRX-' . $createdAt->format('Ymd') . '-' . str_pad($index + 1, 4, '0', STR_PAD_LEFT),
                    'receipt_number' => 'REC-' . $createdAt->format('YmdHis') . $index,
                    'type' => 'sale',
                    'subtotal' => $subtotal,
                    'discount_amount' => $discount,
                    'discount_type' => 'flat',
                    'tax_amount' => 0,
                    'total' => $total,
                    'paid_amount' => $total + 10000,
                    'change_amount' => 10000,
                    'status' => 'completed',
                    'sync_status' => 'synced',
                    'created_at' => $createdAt,
                    'updated_at' => $createdAt,
                ]);

                // Transaction Items
                \App\Models\TransactionItem::create([
                    'transaction_id' => $transaction->id,
                    'product_id' => $p1->id,
                    'product_name' => $p1->name,
                    'sku' => $p1->sku,
                    'barcode' => $p1->barcode,
                    'quantity' => $q1,
                    'unit_price' => $p1->sell_price,
                    'base_price' => $p1->base_price,
                    'subtotal' => $p1->sell_price * $q1,
                    'total' => $p1->sell_price * $q1,
                ]);

                \App\Models\TransactionItem::create([
                    'transaction_id' => $transaction->id,
                    'product_id' => $p4->id,
                    'product_name' => $p4->name,
                    'sku' => $p4->sku,
                    'barcode' => $p4->barcode,
                    'quantity' => $q2,
                    'unit_price' => $p4->sell_price,
                    'base_price' => $p4->base_price,
                    'subtotal' => $p4->sell_price * $q2,
                    'total' => $p4->sell_price * $q2,
                ]);

                // Transaction Payment
                \App\Models\TransactionPayment::create([
                    'transaction_id' => $transaction->id,
                    'method' => $index === 0 ? 'cash' : 'qris_manual',
                    'amount' => $total,
                ]);
            }
        }

        $this->call(SystemSettingSeeder::class);
    }
}
