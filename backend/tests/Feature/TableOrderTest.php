<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Tenant;
use App\Models\Branch;
use App\Models\Product;
use App\Models\Category;
use App\Models\Stock;
use App\Models\SubscriptionPlan;
use App\Models\TenantSubscription;
use App\Models\RestaurantTable;
use App\Models\Transaction;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class TableOrderTest extends TestCase
{
    use RefreshDatabase;

    protected Tenant $tenant;
    protected Branch $branch;
    protected User $cashier;
    protected SubscriptionPlan $fnbPlan;
    protected RestaurantTable $table;
    protected Product $product;

    protected function setUp(): void
    {
        parent::setUp();

        // 1. Create Tenant
        $this->tenant = Tenant::create([
            'name' => 'Gacoan Kediri',
            'slug' => 'gacoan-kediri',
            'email' => 'gacoan@test.com',
            'phone' => '081234567890',
            'status' => 'active',
            'settings' => [
                'business_type' => 'fnb',
            ]
        ]);

        // 2. Create F&B Licensed Subscription Plan
        $this->fnbPlan = SubscriptionPlan::create([
            'name' => 'F&B Plan',
            'slug' => 'fnb-premium',
            'description' => 'FnB Features Plan',
            'price_monthly' => 150000,
            'price_yearly' => 1500000,
            'max_branches' => 5,
            'max_users' => 10,
            'max_products' => 5000,
            'has_fnb_features' => true,
            'is_active' => true,
        ]);

        TenantSubscription::create([
            'tenant_id' => $this->tenant->id,
            'plan_id' => $this->fnbPlan->id,
            'billing_cycle' => 'monthly',
            'amount' => 150000,
            'discount_amount' => 0,
            'final_amount' => 150000,
            'start_date' => now()->subDays(2),
            'end_date' => now()->addDays(28)->toDateString(),
            'status' => 'active',
            'payment_status' => 'paid',
        ]);

        // 3. Create Branch
        $this->branch = Branch::create([
            'tenant_id' => $this->tenant->id,
            'name' => 'Kediri Branch',
            'code' => 'KDR01',
            'is_active' => true,
            'is_main' => true
        ]);

        // 4. Create User Cashier
        $this->cashier = User::create([
            'name' => 'Ahmad Kasir',
            'email' => 'ahmad@test.com',
            'password' => Hash::make('password'),
            'tenant_id' => $this->tenant->id,
            'branch_id' => $this->branch->id,
            'username' => 'ahmadkasir',
            'status' => 'active'
        ]);

        \Spatie\Permission\Models\Role::firstOrCreate(['name' => 'admin', 'guard_name' => 'web']);
        $this->cashier->assignRole('admin');

        // 5. Create Table
        $this->table = RestaurantTable::create([
            'tenant_id' => $this->tenant->id,
            'branch_id' => $this->branch->id,
            'name' => 'Meja 08',
            'qrcode_token' => 'token_test_12345',
            'status' => 'available',
        ]);

        // 6. Create Category and Product
        $category = Category::create([
            'tenant_id' => $this->tenant->id,
            'name' => 'Makanan Utama',
            'slug' => 'makanan-utama',
        ]);

        $this->product = Product::create([
            'tenant_id' => $this->tenant->id,
            'category_id' => $category->id,
            'name' => 'Mie Gacoan Level 3',
            'sell_price' => 15000,
            'base_price' => 10000,
            'is_active' => true,
            'track_stock' => true,
        ]);

        // Set up initial stock of 50 items
        Stock::create([
            'tenant_id' => $this->tenant->id,
            'branch_id' => $this->branch->id,
            'product_id' => $this->product->id,
            'quantity' => 50,
        ]);
    }

    public function test_get_table_info_success()
    {
        $response = $this->getJson("/api/public/table-order/info?token={$this->table->qrcode_token}");

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'data' => [
                    'table_name' => 'Meja 08',
                    'branch_name' => 'Kediri Branch',
                    'tenant_name' => 'Gacoan Kediri'
                ]
            ]);
    }

    public function test_get_table_info_not_found()
    {
        $response = $this->getJson("/api/public/table-order/info?token=non_existent_token");
        $response->assertStatus(404);
    }

    public function test_get_menu_success()
    {
        $response = $this->getJson("/api/public/table-order/menu?token={$this->table->qrcode_token}");

        $response->assertStatus(200)
            ->assertJsonStructure([
                'success',
                'data' => [
                    'categories',
                    'products'
                ]
            ]);
    }

    public function test_checkout_table_order_success()
    {
        $payload = [
            'token' => $this->table->qrcode_token,
            'customer_name' => 'Andi Pelanggan',
            'payment_method' => 'cashier',
            'items' => [
                [
                    'product_id' => $this->product->id,
                    'quantity' => 2,
                    'notes' => 'Ekstra pedas'
                ]
            ]
        ];

        $response = $this->postJson('/api/public/table-order/checkout', $payload);

        $response->assertStatus(201)
            ->assertJson([
                'success' => true,
                'message' => 'Pesanan berhasil dikirim. Silakan tunggu atau lakukan pembayaran.'
            ]);

        $this->assertDatabaseHas('transactions', [
            'tenant_id' => $this->tenant->id,
            'branch_id' => $this->branch->id,
            'table_number' => 'Meja 08',
            'status' => 'pending',
            'total' => 30000,
        ]);

        // Stock shouldn't be decremented yet because transaction status is pending
        $stock = Stock::where('branch_id', $this->branch->id)
            ->where('product_id', $this->product->id)
            ->first();
        $this->assertEquals(50, $stock->quantity);
    }

    public function test_cashier_confirms_table_order_success()
    {
        // 1. Create a pending transaction simulating customer self-order
        $transaction = Transaction::create([
            'tenant_id' => $this->tenant->id,
            'branch_id' => $this->branch->id,
            'user_id' => $this->cashier->id,
            'transaction_code' => Transaction::generateCode($this->branch->id),
            'type' => 'sale',
            'subtotal' => 30000,
            'total' => 30000,
            'status' => 'pending',
            'order_type' => 'dine_in',
            'table_number' => 'Meja 08',
        ]);

        $transaction->items()->create([
            'product_id' => $this->product->id,
            'product_name' => $this->product->name,
            'quantity' => 2,
            'unit_price' => 15000,
            'subtotal' => 30000,
            'total' => 30000,
        ]);

        $transaction->payments()->create([
            'method' => 'cash',
            'amount' => 30000,
        ]);

        // 2. Perform confirm endpoint call
        $response = $this->actingAs($this->cashier)
            ->postJson("/api/admin/table-orders/{$transaction->id}/confirm", [
                'payment_method' => 'cash',
                'paid_amount' => 50000,
            ]);

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'message' => 'Pesanan berhasil dikonfirmasi dan dibayar.'
            ]);

        // 3. Assert status is now completed and change_amount is calculated correctly
        $transaction->refresh();
        $this->assertEquals('completed', $transaction->status);
        $this->assertEquals(50000, $transaction->paid_amount);
        $this->assertEquals(20000, $transaction->change_amount);

        // 4. Assert stock is decremented by 2 (50 - 2 = 48)
        $stock = Stock::where('branch_id', $this->branch->id)
            ->where('product_id', $this->product->id)
            ->first();
        $this->assertEquals(48, $stock->quantity);

        // 5. Assert stock mutation created
        $this->assertDatabaseHas('stock_mutations', [
            'branch_id' => $this->branch->id,
            'product_id' => $this->product->id,
            'type' => 'sale',
            'quantity' => -2,
        ]);
    }
}
