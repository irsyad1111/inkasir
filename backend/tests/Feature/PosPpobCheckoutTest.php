<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\CashRegister;
use App\Models\Employee;
use App\Models\PpobCategory;
use App\Models\PpobProduct;
use App\Models\PpobTransaction;
use App\Models\SubscriptionPlan;
use App\Models\Tenant;
use App\Models\TenantSubscription;
use App\Models\Transaction;
use App\Models\TransactionItem;
use App\Models\TransactionPayment;
use App\Models\User;
use App\Services\DigiflazzService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class PosPpobCheckoutTest extends TestCase
{
    use RefreshDatabase;

    protected Tenant $tenant;
    protected Branch $branch;
    protected User $cashier;
    protected Employee $employee;
    protected PpobCategory $ppobCategory;
    protected PpobProduct $ppobProduct;

    protected function setUp(): void
    {
        parent::setUp();

        // 1. Create Tenant
        $this->tenant = Tenant::create([
            'name' => 'Test Tenant PPOB',
            'slug' => 'test-tenant-ppob',
            'email' => 'tenant-ppob@test.com',
            'status' => 'active',
            'settings' => [
                'payment_cash_active' => true,
                'payment_bank_active' => true,
            ]
        ]);

        // 1b. Create active subscription to bypass EnsureTenantIsActive middleware
        $plan = SubscriptionPlan::create([
            'name' => 'Test Plan', 'slug' => 'test-plan', 'description' => 'Test',
            'price_monthly' => 100000, 'price_yearly' => 1000000,
            'max_branches' => 5, 'max_users' => 5, 'max_products' => 1000, 'is_active' => true,
        ]);
        TenantSubscription::create([
            'tenant_id' => $this->tenant->id, 'plan_id' => $plan->id,
            'billing_cycle' => 'monthly', 'amount' => 100000,
            'discount_amount' => 0, 'final_amount' => 100000,
            'start_date' => now()->subDays(5),
            'end_date' => now()->addDays(25)->toDateString(),
            'status' => 'active', 'payment_status' => 'paid',
        ]);

        // 2. Create Branch
        $this->branch = Branch::create([
            'tenant_id' => $this->tenant->id,
            'name' => 'Branch PPOB Utama',
            'code' => 'B001',
            'is_active' => true,
            'is_main' => true
        ]);

        // 3. Create User Cashier
        $this->cashier = User::create([
            'name' => 'Anto Kasir',
            'email' => 'anto.kasir@test.com',
            'password' => Hash::make('password'),
            'tenant_id' => $this->tenant->id,
            'branch_id' => $this->branch->id,
            'username' => 'antokasir',
            'status' => 'active'
        ]);
        
        \Spatie\Permission\Models\Role::firstOrCreate(['name' => 'admin', 'guard_name' => 'web']);
        $this->cashier->assignRole('admin');

        // 4. Create Employee associated with the User Cashier
        $this->employee = Employee::create([
            'tenant_id' => $this->tenant->id,
            'branch_id' => $this->branch->id,
            'user_id' => $this->cashier->id,
            'employee_code' => 'EMP000001',
            'name' => 'Anto Kasir',
            'email' => 'anto.kasir@test.com',
            'join_date' => '2026-05-19',
            'status' => 'active'
        ]);

        // 5. Create PPOB Category
        $this->ppobCategory = PpobCategory::create([
            'name' => 'Pulsa',
            'slug' => 'pulsa',
            'is_active' => true
        ]);

        // 6. Create PPOB Product
        $this->ppobProduct = PpobProduct::create([
            'category_id' => $this->ppobCategory->id,
            'product_code' => 'sp5000',
            'name' => 'Simpati 5.000',
            'brand' => 'telkomsel',
            'type' => 'pulsa',
            'base_price' => 5100,
            'admin_fee' => 0,
            'is_active' => true
        ]);
    }

    /**
     * Test PPOB checkout fails if cash register is not open.
     */
    public function test_ppob_checkout_fails_if_cash_register_is_closed(): void
    {
        $payload = [
            'ppob_product_id' => $this->ppobProduct->id,
            'customer_no' => '081234567890',
            'payment_method' => 'cash',
        ];

        $response = $this->actingAs($this->cashier, 'sanctum')
            ->postJson('/api/pos/ppob/checkout', $payload);

        $response->assertStatus(400)
            ->assertJson([
                'message' => 'Silakan buka kasir terlebih dahulu.'
            ]);
    }

    /**
     * Test PPOB checkout fails validation on missing parameters.
     */
    public function test_ppob_checkout_validation_failures(): void
    {
        // Open cash register first
        CashRegister::create([
            'branch_id' => $this->branch->id,
            'user_id' => $this->cashier->id,
            'opening_cash' => 100000,
            'status' => 'open',
            'opened_at' => now(),
        ]);

        $payload = [
            'ppob_product_id' => 9999, // Doesn't exist
            'payment_method' => '', // Empty
        ];

        $response = $this->actingAs($this->cashier, 'sanctum')
            ->postJson('/api/pos/ppob/checkout', $payload);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['ppob_product_id', 'customer_no', 'payment_method']);
    }

    /**
     * Test successful PPOB checkout flow.
     */
    public function test_successful_ppob_checkout(): void
    {
        // Set sufficient PPOB balance
        $this->tenant->update(['ppob_balance' => 10000]);

        // 1. Open cash register
        $register = CashRegister::create([
            'branch_id' => $this->branch->id,
            'user_id' => $this->cashier->id,
            'opening_cash' => 100000,
            'status' => 'open',
            'opened_at' => now(),
        ]);

        // 2. Mock Digiflazz Service
        $this->mock(DigiflazzService::class, function ($mock) {
            $mock->shouldReceive('topup')
                ->once()
                ->with('sp5000', '081234567890', \Mockery::type('string'))
                ->andReturn([
                    'success' => true,
                    'data' => [
                        'rc' => '00',
                        'status' => 'sukses',
                        'sn' => 'SN-123456789',
                        'customer_name' => 'Budi Santoso',
                        'message' => 'Topup Sukses',
                    ]
                ]);
        });

        // 3. Perform checkout
        $payload = [
            'ppob_product_id' => $this->ppobProduct->id,
            'customer_no' => '081234567890',
            'payment_method' => 'cash',
            'notes' => 'Test PPOB notes'
        ];

        $response = $this->actingAs($this->cashier, 'sanctum')
            ->postJson('/api/pos/ppob/checkout', $payload);

        // 4. Assert response status and structure
        $response->assertStatus(201)
            ->assertJsonStructure([
                'message',
                'transaction' => [
                    'id',
                    'transaction_code',
                    'total',
                ],
                'ppob_transaction' => [
                    'id',
                    'ref_id',
                    'serial_number',
                    'status',
                ],
                'ppob_balance'
            ]);

        $this->assertEquals(4900, $response->json('ppob_balance'));

        // 5. Assert Database states
        // Transaction Table
        $this->assertDatabaseHas('transactions', [
            'tenant_id' => $this->tenant->id,
            'branch_id' => $this->branch->id,
            'user_id' => $this->cashier->id,
            'type' => 'ppob',
            'total' => 5100,
            'status' => 'completed',
        ]);

        $transaction = Transaction::where('type', 'ppob')->first();

        // Transaction Payment Table
        $this->assertDatabaseHas('transaction_payments', [
            'transaction_id' => $transaction->id,
            'method' => 'cash',
            'amount' => 5100,
        ]);

        // Transaction Item Table
        $this->assertDatabaseHas('transaction_items', [
            'transaction_id' => $transaction->id,
            'product_name' => 'Simpati 5.000',
            'quantity' => 1,
            'unit_price' => 5100,
            'is_ppob' => true,
            'ppob_data' => json_encode(['customer_no' => '081234567890']),
        ]);

        // Ppob Transaction Table
        $this->assertDatabaseHas('ppob_transactions', [
            'tenant_id' => $this->tenant->id,
            'branch_id' => $this->branch->id,
            'user_id' => $this->cashier->id,
            'transaction_id' => $transaction->id,
            'ppob_product_id' => $this->ppobProduct->id,
            'customer_no' => '081234567890',
            'customer_name' => 'Budi Santoso',
            'base_price' => 5100,
            'sell_price' => 5100,
            'serial_number' => 'SN-123456789',
            'status' => 'success',
        ]);

        // Tenant PPOB Balance decremented
        $this->tenant->refresh();
        $this->assertEquals(4900, $this->tenant->ppob_balance);

        // Tenant PPOB Mutation logged
        $this->assertDatabaseHas('tenant_ppob_mutations', [
            'tenant_id' => $this->tenant->id,
            'type' => 'deduction',
            'amount' => 5100,
            'balance_before' => 10000,
            'balance_after' => 4900,
            'reference_id' => $transaction->id,
        ]);

        // Cash Register Table is updated
        $register->refresh();
        $this->assertEquals(5100, $register->total_sales);
        $this->assertEquals(5100, $register->total_cash_in);
        $this->assertEquals(1, $register->total_transactions);
    }

    /**
     * Test PPOB checkout fails if balance is insufficient.
     */
    public function test_ppob_checkout_fails_if_balance_insufficient(): void
    {
        // Balance is 0
        $this->tenant->update(['ppob_balance' => 0]);

        // Open cash register
        CashRegister::create([
            'branch_id' => $this->branch->id,
            'user_id' => $this->cashier->id,
            'opening_cash' => 100000,
            'status' => 'open',
            'opened_at' => now(),
        ]);

        $payload = [
            'ppob_product_id' => $this->ppobProduct->id,
            'customer_no' => '081234567890',
            'payment_method' => 'cash',
        ];

        $response = $this->actingAs($this->cashier, 'sanctum')
            ->postJson('/api/pos/ppob/checkout', $payload);

        $response->assertStatus(422)
            ->assertJson([
                'message' => 'Saldo PPOB owner tidak mencukupi untuk melakukan transaksi ini (Saldo: Rp 0, Butuh: Rp 5.100).'
            ]);
    }

    /**
     * Test get balance API.
     */
    public function test_get_ppob_balance(): void
    {
        $this->tenant->update(['ppob_balance' => 75000]);

        $response = $this->actingAs($this->cashier, 'sanctum')
            ->getJson('/api/pos/ppob/balance');

        $response->assertStatus(200)
            ->assertJson([
                'ppob_balance' => 75000
            ]);
    }

    /**
     * Test topup PPOB balance API.
     */
    /**
     * Test topup PPOB balance API request (Manual method).
     */
    public function test_topup_ppob_balance_manual(): void
    {
        $this->tenant->update(['ppob_balance' => 5000]);

        $payload = [
            'amount'         => 50000,
            'payment_method' => 'manual',
        ];

        $response = $this->actingAs($this->cashier, 'sanctum')
            ->postJson('/api/admin/ppob/balance/topup', $payload);

        $response->assertStatus(200)
            ->assertJson([
                'message' => 'Permintaan top up manual berhasil dibuat. Silakan hubungi Super Admin untuk konfirmasi pembayaran.',
            ]);

        $this->assertDatabaseHas('ppob_topups', [
            'tenant_id'      => $this->tenant->id,
            'amount'         => 50000,
            'payment_method' => 'manual',
            'status'         => 'pending',
        ]);
    }

    /**
     * Test topup PPOB balance API request (Duitku method).
     */
    public function test_topup_ppob_balance_ipaymu(): void
    {
        // Setup mock Duitku system settings
        \App\Models\SystemSetting::setVal('duitku_merchant_code', 'MC12345');
        \App\Models\SystemSetting::setVal('duitku_api_key', 'api_key_duitku_test');
        \App\Models\SystemSetting::setVal('duitku_sandbox', '1');

        $this->mock(\App\Services\DuitkuService::class, function ($mock) {
            $mock->shouldReceive('createInvoice')
                ->once()
                ->andReturn([
                    'url'       => 'https://payment.test/duitku/redirect_link',
                    'reference' => 'duitku_ref_987',
                ]);
        });

        $payload = [
            'amount'         => 50000,
            'payment_method' => 'duitku',
        ];

        $response = $this->actingAs($this->cashier, 'sanctum')
            ->postJson('/api/admin/ppob/balance/topup', $payload);

        $response->assertStatus(200)
            ->assertJson([
                'message'     => 'Request top up Duitku berhasil dibuat.',
                'payment_url' => 'https://payment.test/duitku/redirect_link',
            ]);

        $this->assertDatabaseHas('ppob_topups', [
            'tenant_id'      => $this->tenant->id,
            'amount'         => 50000,
            'payment_method' => 'duitku',
            'status'         => 'pending',
        ]);
    }

    /**
     * Test Superadmin lists and approves a pending topup request.
     */
    public function test_superadmin_lists_and_approves_topup(): void
    {
        // 1. Create a pending manual topup request
        $topup = \App\Models\PpobTopup::create([
            'tenant_id'      => $this->tenant->id,
            'amount'         => 25000,
            'reference'      => 'PPOB-TP-TEST123',
            'payment_method' => 'manual',
            'status'         => 'pending',
        ]);

        $this->tenant->update(['ppob_balance' => 1000]);

        // 2. Access lists as super admin
        $superAdmin = User::create([
            'name'      => 'Super Admin',
            'email'     => 'super@admin.com',
            'password'  => Hash::make('password'),
            'username'  => 'superadmin',
            'status'    => 'active',
        ]);
        $superRole = \Spatie\Permission\Models\Role::firstOrCreate(['name' => 'super_admin', 'guard_name' => 'web']);
        $superAdmin->assignRole('super_admin');

        $responseList = $this->actingAs($superAdmin, 'sanctum')
            ->getJson('/api/super-admin/ppob/topups');

        $responseList->assertStatus(200)
            ->assertJsonFragment(['reference' => 'PPOB-TP-TEST123']);

        // 3. Approve topup request
        $responseApprove = $this->actingAs($superAdmin, 'sanctum')
            ->postJson("/api/super-admin/ppob/topups/{$topup->id}/approve");

        $responseApprove->assertStatus(200)
            ->assertJson([
                'message'      => 'Top up saldo PPOB berhasil disetujui.',
                'ppob_balance' => 26000,
            ]);

        $this->tenant->refresh();
        $this->assertEquals(26000, $this->tenant->ppob_balance);

        $this->assertDatabaseHas('ppob_topups', [
            'id'          => $topup->id,
            'status'      => 'success',
            'approved_by' => $superAdmin->id,
        ]);

        $this->assertDatabaseHas('tenant_ppob_mutations', [
            'tenant_id'      => $this->tenant->id,
            'type'           => 'topup',
            'amount'         => 25000,
            'balance_before' => 1000,
            'balance_after'  => 26000,
        ]);
    }

    /**
     * Test Superadmin performs a manual topup balance injection.
     */
    public function test_superadmin_manual_topup_injection(): void
    {
        $superAdmin = User::create([
            'name'      => 'Super Admin 2',
            'email'     => 'super2@admin.com',
            'password'  => Hash::make('password'),
            'username'  => 'superadmin2',
            'status'    => 'active',
        ]);
        $superRole = \Spatie\Permission\Models\Role::firstOrCreate(['name' => 'super_admin', 'guard_name' => 'web']);
        $superAdmin->assignRole('super_admin');

        $this->tenant->update(['ppob_balance' => 5000]);

        $payload = [
            'tenant_id'   => $this->tenant->id,
            'amount'      => 15000,
            'description' => 'Injecting PPOB promo balance',
        ];

        $response = $this->actingAs($superAdmin, 'sanctum')
            ->postJson('/api/super-admin/ppob/balance/topup-manual', $payload);

        $response->assertStatus(200)
            ->assertJson([
                'message'      => 'Saldo berhasil disesuaikan secara manual.',
                'ppob_balance' => 20000,
            ]);

        $this->tenant->refresh();
        $this->assertEquals(20000, $this->tenant->ppob_balance);

        $this->assertDatabaseHas('tenant_ppob_mutations', [
            'tenant_id'      => $this->tenant->id,
            'type'           => 'topup',
            'amount'         => 15000,
            'balance_before' => 5000,
            'balance_after'  => 20000,
            'description'    => 'Injecting PPOB promo balance',
        ]);

        // Test subtracting balance
        $payloadSubtract = [
            'tenant_id'   => $this->tenant->id,
            'amount'      => 8000,
            'action'      => 'subtract',
            'description' => 'Reducing balance due to correction',
        ];

        $responseSubtract = $this->actingAs($superAdmin, 'sanctum')
            ->postJson('/api/super-admin/ppob/balance/topup-manual', $payloadSubtract);

        $responseSubtract->assertStatus(200)
            ->assertJson([
                'message'      => 'Saldo berhasil disesuaikan secara manual.',
                'ppob_balance' => 12000,
            ]);

        // Test setting balance directly
        $payloadSet = [
            'tenant_id'   => $this->tenant->id,
            'amount'      => 50000,
            'action'      => 'set',
            'description' => 'Setting exact balance',
        ];

        $responseSet = $this->actingAs($superAdmin, 'sanctum')
            ->postJson('/api/super-admin/ppob/balance/topup-manual', $payloadSet);

        $responseSet->assertStatus(200)
            ->assertJson([
                'message'      => 'Saldo berhasil disesuaikan secara manual.',
                'ppob_balance' => 50000,
            ]);
    }

    /**
     * Test Duitku webhook callback completes PPOB topup request successfully.
     */
    public function test_webhook_completes_ppob_topup(): void
    {
        $topup = \App\Models\PpobTopup::create([
            'tenant_id'      => $this->tenant->id,
            'amount'         => 100000,
            'reference'      => 'PPOB-TP-WEBHOOK123',
            'payment_method' => 'duitku',
            'status'         => 'pending',
        ]);

        $this->tenant->update(['ppob_balance' => 1000]);

        // Set Duitku system API key (required by duitkuCallback for platform payments)
        \App\Models\SystemSetting::setVal('duitku_api_key', 'test_api_key');

        // Mock DuitkuService to skip real signature validation
        $this->mock(\App\Services\DuitkuService::class, function ($mock) {
            $mock->shouldReceive('validateCallbackSignature')
                ->once()
                ->andReturn(true);
        });

        // Duitku callback uses merchantOrderId + resultCode
        $payload = [
            'merchantOrderId' => 'PPOB-TP-WEBHOOK123',
            'resultCode'      => '00', // 00 = paid/success in Duitku
        ];

        $response = $this->postJson('/api/payment/duitku/callback', $payload);

        $response->assertStatus(200);

        $this->tenant->refresh();
        $this->assertEquals(101000, $this->tenant->ppob_balance);

        $topup->refresh();
        $this->assertEquals('success', $topup->status);

        $this->assertDatabaseHas('tenant_ppob_mutations', [
            'tenant_id'      => $this->tenant->id,
            'type'           => 'topup',
            'amount'         => 100000,
            'balance_before' => 1000,
            'balance_after'  => 101000,
        ]);
    }

    /**
     * Test get PPOB mutations API.
     */
    public function test_get_ppob_mutations(): void
    {
        $this->tenant->update(['ppob_balance' => 5000]);

        // Create mutation manually to check API
        \App\Models\TenantPpobMutation::create([
            'tenant_id'      => $this->tenant->id,
            'type'           => 'topup',
            'amount'         => 50000,
            'balance_before' => 5000,
            'balance_after'  => 55000,
            'description'    => 'Test manual mutation',
        ]);

        $response = $this->actingAs($this->cashier, 'sanctum')
            ->getJson('/api/admin/ppob/balance/mutations');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'data' => [
                    '*' => [
                        'id',
                        'tenant_id',
                        'type',
                        'amount',
                        'balance_before',
                        'balance_after',
                        'description',
                        'created_at',
                    ]
                ]
            ]);
    }

    /**
     * Test refund PPOB balance when callback signals failed transaction.
     */
    public function test_callback_refunds_ppob_balance_on_failure(): void
    {
        $this->tenant->update(['ppob_balance' => 4900]);

        $transaction = Transaction::create([
            'tenant_id'        => $this->tenant->id,
            'branch_id'        => $this->branch->id,
            'user_id'          => $this->cashier->id,
            'transaction_code' => 'TRX-PPOB-TEST',
            'type'             => 'ppob',
            'subtotal'         => 5100,
            'discount_amount'  => 0,
            'tax_amount'       => 0,
            'service_charge'   => 0,
            'total'            => 5100,
            'paid_amount'      => 5100,
            'change_amount'    => 0,
            'status'           => 'completed',
        ]);

        $ppobTrx = PpobTransaction::create([
            'tenant_id'       => $this->tenant->id,
            'branch_id'       => $this->branch->id,
            'user_id'         => $this->cashier->id,
            'transaction_id'  => $transaction->id,
            'ppob_product_id' => $this->ppobProduct->id,
            'ref_id'          => 'PPOB-CALLBACKREF',
            'customer_no'     => '081234567890',
            'base_price'      => 5100,
            'sell_price'      => 5100,
            'admin_fee'       => 0,
            'profit'          => 0,
            'status'          => 'pending',
        ]);

        $payload = [
            'data' => [
                'ref_id' => 'PPOB-CALLBACKREF',
                'status' => 'Gagal',
                'sn'     => null,
                'message'=> 'Nomor salah atau digiflazz error',
            ]
        ];

        $response = $this->postJson('/api/digiflazz/callback', $payload);

        $response->assertStatus(200)
            ->assertJson(['success' => true]);

        // Tenant PPOB Balance is refunded: 4900 + 5100 = 10000
        $this->tenant->refresh();
        $this->assertEquals(10000, $this->tenant->ppob_balance);

        // Refund mutation logged
        $this->assertDatabaseHas('tenant_ppob_mutations', [
            'tenant_id' => $this->tenant->id,
            'type'      => 'refund',
            'amount'    => 5100,
            'balance_before' => 4900,
            'balance_after'  => 10000,
        ]);

        // Original transaction is set to voided
        $transaction->refresh();
        $this->assertEquals('voided', $transaction->status);

        // Ppob transaction status is set to failed
        $ppobTrx->refresh();
        $this->assertEquals('failed', $ppobTrx->status);
    }
}

