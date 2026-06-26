<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\CashRegister;
use App\Models\Employee;
use App\Models\Tenant;
use App\Models\Transaction;
use App\Models\TransactionItem;
use App\Models\TransactionPayment;
use App\Models\User;
use App\Models\Product;
use App\Models\Stock;
use App\Models\Supplier;
use App\Models\TenantSubscription;
use App\Models\SubscriptionPlan;
use App\Models\Member;
use App\Models\MemberPointConfig;
use App\Services\DuitkuService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class ConsignmentBalanceTest extends TestCase
{
    use RefreshDatabase;

    protected Tenant $tenant;
    protected SubscriptionPlan $plan;
    protected TenantSubscription $subscription;
    protected Branch $branch;
    protected User $cashier;
    protected Employee $employee;
    protected Supplier $supplier;
    protected Product $product;
    protected Member $member;

    protected function setUp(): void
    {
        parent::setUp();

        // 1. Create Subscription Plan
        $this->plan = SubscriptionPlan::create([
            'name' => 'Premium Test',
            'slug' => 'premium-test',
            'description' => 'Test',
            'price_monthly' => 100000,
            'price_yearly' => 1000000,
            'max_branches' => 5,
            'max_users' => 5,
            'max_products' => 100,
            'is_active' => true,
        ]);

        // 2. Create Tenant
        $this->tenant = Tenant::create([
            'name' => 'Test Tenant Cashier',
            'slug' => 'test-tenant-cashier',
            'email' => 'tenant-cashier@test.com',
            'status' => 'active',
            'settings' => [
                'payment_cash_active' => true,
                'payment_bank_active' => true,
                'duitku_merchant_code' => 'MC12345',
                'duitku_api_key' => 'api_key_test',
                'duitku_sandbox' => true,
            ]
        ]);

        // 3. Create Tenant Subscription to bypass EnsureTenantIsActive middleware
        $this->subscription = TenantSubscription::create([
            'tenant_id' => $this->tenant->id,
            'plan_id' => $this->plan->id,
            'billing_cycle' => 'monthly',
            'amount' => 100000,
            'discount_amount' => 0,
            'final_amount' => 100000,
            'start_date' => now()->subDays(5),
            'end_date' => now()->addDays(25)->toDateString(),
            'status' => 'active',
            'payment_status' => 'paid',
        ]);

        // 4. Create Branch
        $this->branch = Branch::create([
            'tenant_id' => $this->tenant->id,
            'name' => 'Branch Cashier Utama',
            'code' => 'B001',
            'is_active' => true,
            'is_main' => true
        ]);

        // 5. Create User Cashier
        $this->cashier = User::create([
            'name' => 'Budi Kasir',
            'email' => 'budi.kasir@test.com',
            'password' => Hash::make('password'),
            'tenant_id' => $this->tenant->id,
            'branch_id' => $this->branch->id,
            'username' => 'budikasir',
            'status' => 'active'
        ]);

        \Spatie\Permission\Models\Role::firstOrCreate(['name' => 'admin', 'guard_name' => 'web']);
        $this->cashier->assignRole('admin');

        // 6. Create Employee associated with the User Cashier
        $this->employee = Employee::create([
            'tenant_id' => $this->tenant->id,
            'branch_id' => $this->branch->id,
            'user_id' => $this->cashier->id,
            'employee_code' => 'EMP000001',
            'name' => 'Budi Kasir',
            'email' => 'budi.kasir@test.com',
            'join_date' => '2026-05-19',
            'status' => 'active'
        ]);

        // 7. Create Supplier
        $this->supplier = Supplier::create([
            'tenant_id' => $this->tenant->id,
            'name' => 'Supplier Konsinyasi A',
            'code' => 'SUPA',
            'contact_name' => 'John Supplier',
            'phone' => '08987654321',
            'email' => 'supplier@test.com',
            'balance' => 0.00,
            'is_active' => true,
        ]);

        // 8. Create Product associated with Supplier (Harga Modal = 10.000, Harga Jual = 15.000)
        $this->product = Product::create([
            'tenant_id' => $this->tenant->id,
            'supplier_id' => $this->supplier->id,
            'name' => 'Kopi Susu Konsinyasi',
            'sku' => 'KOPI-KONSI',
            'barcode' => '12345678',
            'base_price' => 10000, // Harga Modal
            'sell_price' => 15000, // Harga Jual
            'track_stock' => true,
            'allow_negative_stock' => false,
            'is_active' => true
        ]);

        // Initial Stock = 10
        Stock::create([
            'product_id' => $this->product->id,
            'branch_id' => $this->branch->id,
            'quantity' => 10,
            'min_stock' => 2
        ]);

        // 9. Create Member & Points Config
        $this->member = Member::create([
            'tenant_id' => $this->tenant->id,
            'name' => 'Jane Doe',
            'email' => 'jane@doe.com',
            'phone' => '081299999999',
            'total_points' => 100,
        ]);

        MemberPointConfig::create([
            'tenant_id' => $this->tenant->id,
            'is_enabled' => true,
            'earn_type' => 'per_amount',
            'earn_value' => 10000,
            'earn_point' => 10,
            'min_transaction' => 0,
            'redeem_rate' => 100,
        ]);

        // Mock Http for external integrations
        \Illuminate\Support\Facades\Http::fake([
            'https://api.fonnte.com/*' => \Illuminate\Support\Facades\Http::response(['status' => true], 200),
            'https://inmarketplace.test/*' => \Illuminate\Support\Facades\Http::response(['status' => true], 200),
        ]);
    }

    /**
     * Test successful cash checkout increments the supplier's balance by (base_price * quantity).
     */
    public function test_cash_checkout_accumulates_supplier_consignment_balance(): void
    {
        // Open cash register
        $register = CashRegister::create([
            'branch_id' => $this->branch->id,
            'user_id' => $this->cashier->id,
            'opening_cash' => 100000,
            'status' => 'open',
            'opened_at' => now(),
        ]);

        $payload = [
            'items' => [
                [
                    'product_id' => $this->product->id,
                    'quantity' => 2, // 2 units
                    'unit_price' => 15000,
                    'discount_amount' => 0,
                ]
            ],
            'member_id' => $this->member->id,
            'payments' => [
                [
                    'method' => 'cash',
                    'amount' => 30000,
                ]
            ],
            'paid_amount' => 30000,
        ];

        $response = $this->actingAs($this->cashier, 'sanctum')
            ->postJson('/api/pos/checkout', $payload);

        $response->assertStatus(201);

        // Verify supplier balance: base_price is 10000, quantity is 2.
        // Incremented balance = 10000 * 2 = 20000
        $this->supplier->refresh();
        $this->assertEquals(20000, (float)$this->supplier->balance);
    }

    /**
     * Test QRIS payment callback increments the supplier's balance when completed.
     */
    public function test_qris_checkout_delays_consignment_balance_accrual_until_completed(): void
    {
        $register = CashRegister::create([
            'branch_id' => $this->branch->id,
            'user_id' => $this->cashier->id,
            'opening_cash' => 100000,
            'status' => 'open',
            'opened_at' => now(),
        ]);

        // Mock Duitku Service
        $this->mock(DuitkuService::class, function ($mock) {
            $mock->shouldReceive('getCredentials')
                ->andReturn([
                    'merchant_code' => 'MC12345',
                    'api_key' => 'api_key_test',
                ]);

            $mock->shouldReceive('createInvoice')
                ->once()
                ->andReturn([
                    'url' => 'https://payment.test/duitku/redirect_link',
                    'reference' => 'duitku_ref_abc',
                    'raw_result' => [],
                ]);
        });

        $payload = [
            'items' => [
                [
                    'product_id' => $this->product->id,
                    'quantity' => 3, // 3 units, should accrue 30000 eventually
                    'unit_price' => 15000,
                    'discount_amount' => 0,
                ]
            ],
            'payments' => [
                [
                    'method' => 'qris_duitku',
                    'amount' => 45000,
                ]
            ],
            'paid_amount' => 45000,
        ];

        $response = $this->actingAs($this->cashier, 'sanctum')
            ->postJson('/api/pos/checkout', $payload);

        $response->assertStatus(201);

        // Assert transaction status is pending
        $transaction = Transaction::where('type', 'sale')->first();
        $this->assertEquals('pending', $transaction->status);

        // Assert supplier balance is still 0
        $this->supplier->refresh();
        $this->assertEquals(0, (float)$this->supplier->balance);

        // Mock Duitku callback validation
        $this->mock(DuitkuService::class, function ($mock) {
            $mock->shouldReceive('validateCallbackSignature')
                ->once()
                ->andReturn(true);
            
            $mock->shouldReceive('getCredentials')
                ->andReturn([
                    'merchant_code' => 'MC12345',
                    'api_key' => 'api_key_test',
                ]);
        });

        // Trigger callback
        $callbackPayload = [
            'merchantOrderId' => $transaction->transaction_code,
            'resultCode' => '00',
            'paymentCode' => 'SP',
        ];

        $callbackResponse = $this->postJson('/api/payment/duitku/callback', $callbackPayload);
        $callbackResponse->assertStatus(200);

        // Assert transaction is completed
        $transaction->refresh();
        $this->assertEquals('completed', $transaction->status);

        // Assert supplier balance is now 30000
        $this->supplier->refresh();
        $this->assertEquals(30000, (float)$this->supplier->balance);
    }

    /**
     * Test returning consignment products decrements the supplier's balance.
     */
    public function test_return_reduces_supplier_consignment_balance(): void
    {
        // 1. Create completed transaction directly (selling 3 items)
        $transaction = Transaction::create([
            'tenant_id' => $this->tenant->id,
            'branch_id' => $this->branch->id,
            'user_id' => $this->cashier->id,
            'transaction_code' => 'TRX-' . time(),
            'type' => 'sale',
            'status' => 'completed',
            'subtotal' => 45000,
            'discount' => 0,
            'tax' => 0,
            'service' => 0,
            'total' => 45000,
            'paid_amount' => 45000,
            'change' => 0,
        ]);

        TransactionItem::create([
            'transaction_id' => $transaction->id,
            'product_id' => $this->product->id,
            'product_name' => $this->product->name,
            'barcode' => $this->product->barcode,
            'sku' => $this->product->sku,
            'quantity' => 3,
            'unit_price' => 15000,
            'base_price' => 10000,
            'discount_amount' => 0,
            'tax_rate' => 0,
            'tax_amount' => 0,
            'subtotal' => 45000,
            'total' => 45000,
        ]);

        // Manually accrue balance to represent initial sale state
        $this->supplier->update(['balance' => 30000]);

        // 2. Perform return of 1 item using PosService directly
        $posService = app(\App\Services\PosService::class);
        $posService->processReturn($transaction, [
            [
                'product_id' => $this->product->id,
                'product_name' => $this->product->name,
                'quantity' => 1, // return 1 unit
                'unit_price' => 15000,
                'base_price' => 10000,
                'subtotal' => 15000,
                'total' => 15000,
            ]
        ], $this->cashier->id);

        // Assert supplier balance decreased from 30000 to 20000 (30000 - 10000 * 1)
        $this->supplier->refresh();
        $this->assertEquals(20000, (float)$this->supplier->balance);
    }
}
