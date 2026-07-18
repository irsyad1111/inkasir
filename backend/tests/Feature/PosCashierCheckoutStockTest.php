<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\CashRegister;
use App\Models\Employee;
use App\Models\Tenant;
use App\Models\TenantSubscription;
use App\Models\SubscriptionPlan;
use App\Models\Transaction;
use App\Models\TransactionItem;
use App\Models\TransactionPayment;
use App\Models\User;
use App\Models\Product;
use App\Models\Stock;
use App\Models\StockMutation;
use App\Models\Member;
use App\Models\MemberPointConfig;
use App\Models\MemberPoint;
use App\Services\DuitkuService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class PosCashierCheckoutStockTest extends TestCase
{
    use RefreshDatabase;

    protected Tenant $tenant;
    protected Branch $branch;
    protected User $cashier;
    protected Employee $employee;
    protected Product $product;
    protected Member $member;

    protected function setUp(): void
    {
        parent::setUp();

        // 1. Create Tenant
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
            'name' => 'Branch Cashier Utama',
            'code' => 'B001',
            'is_active' => true,
            'is_main' => true
        ]);

        // 3. Create User Cashier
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

        // 4. Create Employee associated with the User Cashier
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

        // 5. Create Product
        $this->product = Product::create([
            'tenant_id' => $this->tenant->id,
            'name' => 'Kopi Susu',
            'sku' => 'KOPI-SUSU',
            'barcode' => '12345678',
            'base_price' => 10000,
            'price' => 15000,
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

        // 6. Create Member & Points Config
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
            'earn_point' => 10, // 10 points per 10k spend
            'min_transaction' => 0,
            'redeem_rate' => 100, // 1 point = 100 IDR
        ]);
    }

    /**
     * Test successful cash checkout deducts stock and updates register and member points immediately.
     */
    public function test_cash_checkout_updates_everything_immediately(): void
    {
        // 1. Open cash register
        $register = CashRegister::create([
            'branch_id' => $this->branch->id,
            'user_id' => $this->cashier->id,
            'opening_cash' => 100000,
            'status' => 'open',
            'opened_at' => now(),
        ]);

        // 2. Perform checkout
        $payload = [
            'items' => [
                [
                    'product_id' => $this->product->id,
                    'quantity' => 2,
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

        // Assert stock is decremented: 10 - 2 = 8
        $stock = Stock::where('product_id', $this->product->id)->where('branch_id', $this->branch->id)->first();
        $this->assertEquals(8, $stock->quantity);

        // Assert stock mutation is logged
        $this->assertDatabaseHas('stock_mutations', [
            'product_id' => $this->product->id,
            'branch_id' => $this->branch->id,
            'quantity' => -2,
            'type' => 'sale',
        ]);

        // Assert register stats updated
        $register->refresh();
        $this->assertEquals(30000, $register->total_sales);
        $this->assertEquals(30000, $register->total_cash_in);
        $this->assertEquals(1, $register->total_transactions);

        // Assert member points updated
        $this->member->refresh();
        $this->assertEquals(130, $this->member->total_points); // 100 + 30 earned
    }

    /**
     * Test QRIS checkout (Duitku) does NOT deduct stock, register, or member points immediately, but does so on callback.
     */
    public function test_qris_checkout_delays_updates_until_callback(): void
    {
        // 1. Open cash register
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

        // 2. Perform checkout
        $payload = [
            'items' => [
                [
                    'product_id' => $this->product->id,
                    'quantity' => 3,
                    'unit_price' => 15000,
                    'discount_amount' => 0,
                ]
            ],
            'member_id' => $this->member->id,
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

        // Assert stock is NOT decremented: still 10
        $stock = Stock::where('product_id', $this->product->id)->where('branch_id', $this->branch->id)->first();
        $this->assertEquals(10, $stock->quantity);

        // Assert stock mutation is NOT logged
        $this->assertDatabaseMissing('stock_mutations', [
            'product_id' => $this->product->id,
            'branch_id' => $this->branch->id,
        ]);

        // Assert register stats NOT updated
        $register->refresh();
        $this->assertEquals(0, $register->total_sales);
        $this->assertEquals(0, $register->total_cash_in);
        $this->assertEquals(0, $register->total_transactions);

        // Assert member points NOT updated
        $this->member->refresh();
        $this->assertEquals(100, $this->member->total_points);

        // Mock Duitku signature validation for callback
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

        // 3. Callback hits /api/payment/duitku/callback
        $callbackPayload = [
            'merchantOrderId' => $transaction->transaction_code,
            'resultCode' => '00', // 00 = paid/success
            'paymentCode' => 'SP', // QRIS
        ];

        $callbackResponse = $this->postJson('/api/payment/duitku/callback', $callbackPayload);
        $callbackResponse->assertStatus(200);

        // Assert transaction status is now completed
        $transaction->refresh();
        $this->assertEquals('completed', $transaction->status);

        // Assert stock IS decremented: 10 - 3 = 7
        $stock->refresh();
        $this->assertEquals(7, $stock->quantity);

        // Assert stock mutation IS logged
        $this->assertDatabaseHas('stock_mutations', [
            'product_id' => $this->product->id,
            'branch_id' => $this->branch->id,
            'quantity' => -3,
            'type' => 'sale',
        ]);

        // Assert register stats ARE updated (excluding cash_in since it's QRIS/non-cash)
        $register->refresh();
        $this->assertEquals(45000, $register->total_sales);
        $this->assertEquals(0, $register->total_cash_in);
        $this->assertEquals(1, $register->total_transactions);

        // Assert member points ARE updated
        $this->member->refresh();
        $this->assertEquals(140, $this->member->total_points); // 100 + 40 earned
    }

    /**
     * Test that queue_number is correctly generated and incremented for F&B business type.
     */
    public function test_fnb_checkout_generates_queue_number(): void
    {
        // Set tenant business_type to fnb
        $settings = $this->tenant->settings;
        $settings['business_type'] = 'fnb';
        $this->tenant->update(['settings' => $settings]);

        // 1. Open cash register
        $register = CashRegister::create([
            'branch_id' => $this->branch->id,
            'user_id' => $this->cashier->id,
            'opening_cash' => 100000,
            'status' => 'open',
            'opened_at' => now(),
        ]);

        // 2. Perform checkout 1 (no order_type specified)
        $payload1 = [
            'items' => [
                [
                    'product_id' => $this->product->id,
                    'quantity' => 1,
                    'unit_price' => 15000,
                    'discount_amount' => 0,
                ]
            ],
            'payments' => [
                [
                    'method' => 'cash',
                    'amount' => 15000,
                ]
            ],
            'paid_amount' => 15000,
        ];

        $response1 = $this->actingAs($this->cashier, 'sanctum')
            ->postJson('/api/pos/checkout', $payload1);

        $response1->assertStatus(201);
        $data1 = $response1->json();
        $this->assertNotNull($data1['transaction']['queue_number']);
        $this->assertEquals(1, $data1['transaction']['queue_number']);
        $this->assertEquals('dine_in', $data1['transaction']['order_type']);

        // 3. Perform checkout 2 (with order_type = takeaway)
        $payload2 = [
            'items' => [
                [
                    'product_id' => $this->product->id,
                    'quantity' => 1,
                    'unit_price' => 15000,
                    'discount_amount' => 0,
                ]
            ],
            'order_type' => 'takeaway',
            'payments' => [
                [
                    'method' => 'cash',
                    'amount' => 15000,
                ]
            ],
            'paid_amount' => 15000,
        ];

        $response2 = $this->actingAs($this->cashier, 'sanctum')
            ->postJson('/api/pos/checkout', $payload2);

        $response2->assertStatus(201);
        $data2 = $response2->json();
        $this->assertNotNull($data2['transaction']['queue_number']);
        $this->assertEquals(2, $data2['transaction']['queue_number']);
        $this->assertEquals('takeaway', $data2['transaction']['order_type']);
    }

    public function test_checkout_with_tax_amount_saves_tax_correctly(): void
    {
        // 1. Open cash register
        $register = CashRegister::create([
            'branch_id' => $this->branch->id,
            'user_id' => $this->cashier->id,
            'opening_cash' => 100000,
            'status' => 'open',
            'opened_at' => now(),
        ]);

        // 2. Perform checkout with tax_amount
        $payload = [
            'items' => [
                [
                    'product_id' => $this->product->id,
                    'quantity' => 2,
                    'unit_price' => 15000,
                    'discount_amount' => 0,
                ]
            ],
            'tax_amount' => 3000, // e.g. 10% tax
            'payments' => [
                [
                    'method' => 'cash',
                    'amount' => 33000,
                ]
            ],
            'paid_amount' => 33000,
        ];

        $response = $this->actingAs($this->cashier, 'sanctum')
            ->postJson('/api/pos/checkout', $payload);

        $response->assertStatus(201);
        $data = $response->json();
        
        $this->assertEquals(3000, $data['transaction']['tax_amount']);
        $this->assertEquals(33000, $data['transaction']['total']);
    }

    public function test_checkout_bundle_product_deducts_component_stocks(): void
    {
        // 1. Open cash register
        $register = CashRegister::create([
            'branch_id' => $this->branch->id,
            'user_id' => $this->cashier->id,
            'opening_cash' => 100000,
            'status' => 'open',
            'opened_at' => now(),
        ]);

        // 2. Create components (child products)
        $component1 = Product::create([
            'tenant_id' => $this->tenant->id,
            'name' => 'Component Product A',
            'base_price' => 5000,
            'sell_price' => 7000,
            'track_stock' => true,
            'allow_negative_stock' => false,
            'is_active' => true,
        ]);

        $component2 = Product::create([
            'tenant_id' => $this->tenant->id,
            'name' => 'Component Product B',
            'base_price' => 3000,
            'sell_price' => 5000,
            'track_stock' => true,
            'allow_negative_stock' => false,
            'is_active' => true,
        ]);

        // Set initial stock for components
        Stock::create([
            'product_id' => $component1->id,
            'branch_id' => $this->branch->id,
            'quantity' => 10.00,
            'min_stock' => 0,
        ]);

        Stock::create([
            'product_id' => $component2->id,
            'branch_id' => $this->branch->id,
            'quantity' => 5.00,
            'min_stock' => 0,
        ]);

        // 3. Create bundle product
        $bundle = Product::create([
            'tenant_id' => $this->tenant->id,
            'name' => 'Paket Hemat AB',
            'base_price' => 7000,
            'sell_price' => 10000,
            'track_stock' => false,
            'is_active' => true,
            'is_bundle' => true,
        ]);

        // Add bundle components: 2x Component A, 1x Component B
        $bundle->bundleComponents()->create([
            'tenant_id' => $this->tenant->id,
            'child_product_id' => $component1->id,
            'quantity' => 2.00,
        ]);

        $bundle->bundleComponents()->create([
            'tenant_id' => $this->tenant->id,
            'child_product_id' => $component2->id,
            'quantity' => 1.00,
        ]);

        // 4. Assert bundle dynamic stock calculation
        // Component 1 has 10 stock, needs 2 per bundle -> 10/2 = 5 bundles possible
        // Component 2 has 5 stock, needs 1 per bundle -> 5/1 = 5 bundles possible
        // So total bundle stock should be 5
        $this->assertEquals(5.00, $bundle->getStockForBranch($this->branch->id));

        // 5. Checkout the bundle
        $payload = [
            'items' => [
                [
                    'product_id' => $bundle->id,
                    'quantity' => 2, // Check out 2 bundles
                    'unit_price' => 10000,
                    'discount_amount' => 0,
                ]
            ],
            'payments' => [
                [
                    'method' => 'cash',
                    'amount' => 20000,
                ]
            ],
            'paid_amount' => 20000,
        ];

        $response = $this->actingAs($this->cashier, 'sanctum')
            ->postJson('/api/pos/checkout', $payload);

        $response->assertStatus(201);

        // 6. Verify stocks after checkout
        // Component 1 should be: 10 - (2 * 2) = 6
        // Component 2 should be: 5 - (2 * 1) = 3
        $this->assertEquals(6.00, Stock::where('product_id', $component1->id)->where('branch_id', $this->branch->id)->value('quantity'));
        $this->assertEquals(3.00, Stock::where('product_id', $component2->id)->where('branch_id', $this->branch->id)->value('quantity'));

        // New bundle dynamic stock should be: min(6/2, 3/1) = 3
        $this->assertEquals(3.00, $bundle->getStockForBranch($this->branch->id));

        // Verify stock mutations were created
        $this->assertDatabaseHas('stock_mutations', [
            'product_id' => $component1->id,
            'branch_id' => $this->branch->id,
            'quantity' => -4.00,
        ]);

        $this->assertDatabaseHas('stock_mutations', [
            'product_id' => $component2->id,
            'branch_id' => $this->branch->id,
            'quantity' => -2.00,
        ]);
    }
}
