<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Tenant;
use App\Models\Branch;
use App\Models\Product;
use App\Models\SubscriptionPlan;
use App\Models\TenantSubscription;
use App\Models\TenantQrisRequest;
use App\Models\TenantQrisWithdrawal;
use App\Models\Transaction;
use App\Models\SystemSetting;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class XenditPlatformTest extends TestCase
{
    use RefreshDatabase;

    protected Tenant $tenant;
    protected Branch $branch;
    protected User $adminUser;
    protected SubscriptionPlan $premiumPlan;

    protected function setUp(): void
    {
        parent::setUp();

        // Seed Roles
        $roles = ['super_admin', 'admin', 'sales'];
        foreach ($roles as $role) {
            \Spatie\Permission\Models\Role::firstOrCreate(['name' => $role, 'guard_name' => 'web']);
        }

        // System Settings for Xendit
        SystemSetting::setVal('xendit_api_key', 'xnd_test_api_key');
        SystemSetting::setVal('xendit_webhook_token', 'xendit_webhook_secret_token');
        SystemSetting::setVal('xendit_sandbox_mode', '1');
        SystemSetting::setVal('xendit_platform_fee_percent', '2');

        // Create Tenant
        $this->tenant = Tenant::create([
            'name' => 'Kopi XenPlatform',
            'slug' => 'kopi-xenplatform',
            'email' => 'kopi@xendit.com',
            'phone' => '08122334455',
            'status' => 'active',
        ]);

        // Create Branch
        $this->branch = Branch::create([
            'tenant_id' => $this->tenant->id,
            'code'      => 'MAIN',
            'name'      => 'Cabang Xendit',
            'is_main'   => true,
            'is_active' => true,
        ]);

        // Create Admin User
        $this->adminUser = User::create([
            'tenant_id' => $this->tenant->id,
            'branch_id' => $this->branch->id,
            'name'      => 'Admin Xendit',
            'email'     => 'admin@xendit.com',
            'password'  => bcrypt('password123'),
            'status'    => 'active',
        ]);
        $this->adminUser->assignRole('admin');

        // Create Premium Plan with QRIS Terpusat active
        $this->premiumPlan = SubscriptionPlan::create([
            'name' => 'Premium Plan',
            'slug' => 'premium',
            'description' => 'Premium Plan description',
            'price_monthly' => 149000,
            'price_yearly' => 1490000,
            'max_branches' => 999,
            'max_users' => 999,
            'max_products' => 9999,
            'has_shared_qris' => true,
            'is_active' => true,
        ]);

        // Add Active Subscription
        TenantSubscription::create([
            'tenant_id' => $this->tenant->id,
            'plan_id' => $this->premiumPlan->id,
            'billing_cycle' => 'monthly',
            'amount' => 149000,
            'final_amount' => 149000,
            'start_date' => now(),
            'end_date' => now()->addMonth(),
            'status' => 'active',
        ]);
    }

    /**
     * Test QRIS Request approval triggers Xendit sub-account creation.
     */
    public function test_qris_approval_creates_xendit_subaccount()
    {
        Http::fake([
            'https://api.xendit.co/v2/accounts' => Http::response([
                'id' => 'acc_mocked_xendit_sub_1234',
                'type' => 'OWNED',
                'status' => 'REGISTERED'
            ], 200)
        ]);

        $qrisRequest = TenantQrisRequest::create([
            'tenant_id' => $this->tenant->id,
            'owner_name' => 'Budi Santoso',
            'ktp_number' => '1234567890123456',
            'ktp_image' => 'ktp.jpg',
            'business_location' => 'Lamongan',
            'business_image' => 'business.jpg',
            'status' => 'pending',
        ]);

        $superAdmin = User::create([
            'name' => 'Superadmin',
            'email' => 'superadmin@test.com',
            'password' => bcrypt('password123'),
            'status' => 'active',
        ]);
        $superAdmin->assignRole('super_admin');

        $response = $this->actingAs($superAdmin)
            ->postJson("/api/super-admin/qris-verification/{$qrisRequest->id}/approve");

        $response->assertStatus(200);

        $this->tenant->refresh();
        $this->assertEquals('approved', $this->tenant->qris_status);
        $this->assertEquals('acc_mocked_xendit_sub_1234', $this->tenant->xendit_sub_account_id);
        $this->assertEquals('active', $this->tenant->xendit_sub_account_status);
    }

    /**
     * Test checkout POS using qris_shared payment method generates Xendit invoice.
     */
    public function test_checkout_shared_qris_creates_invoice()
    {
        // Pre-approve tenant and set sub-account ID
        $this->tenant->update([
            'qris_status' => 'approved',
            'xendit_sub_account_id' => 'acc_mocked_xendit_sub_1234'
        ]);

        // Open cash register session
        \App\Models\CashRegister::create([
            'branch_id' => $this->branch->id,
            'user_id' => $this->adminUser->id,
            'opening_cash' => 100000,
            'status' => 'open',
            'opened_at' => now(),
        ]);

        // Create product
        $product = Product::create([
            'tenant_id' => $this->tenant->id,
            'category_id' => null,
            'name' => 'Kopi Susu Xendit',
            'sell_price' => 15000,
            'is_active' => true,
        ]);

        Http::fake([
            'https://api.xendit.co/qr_codes' => Http::response([
                'id' => 'qr_mocked_code_9999',
                'qr_string' => '00020101021226570011ID.DANA.WWW...',
                'status' => 'ACTIVE'
            ], 200)
        ]);

        $payload = [
            'items' => [
                [
                    'product_id' => $product->id,
                    'quantity' => 2,
                    'unit_price' => 15000,
                    'discount_amount' => 0,
                ]
            ],
            'payments' => [
                [
                    'method' => 'qris_shared',
                    'amount' => 30000,
                ]
            ]
        ];

        $response = $this->actingAs($this->adminUser)
            ->postJson('/api/pos/checkout', $payload);

        $response->assertStatus(201);
        $response->assertJsonStructure([
            'message',
            'qr_string',
            'reference',
            'transaction'
        ]);

        $this->assertEquals('00020101021226570011ID.DANA.WWW...', $response->json('qr_string'));
        $this->assertEquals('qr_mocked_code_9999', $response->json('reference'));
    }

    /**
     * Test Xendit Webhook completes transaction and updates tenant's qris_balance.
     */
    public function test_webhook_callback_completes_payment()
    {
        $this->tenant->update([
            'qris_status' => 'approved',
            'xendit_sub_account_id' => 'acc_mocked_xendit_sub_1234',
            'qris_balance' => 10000
        ]);

        SystemSetting::setVal('xendit_master_account_id', 'master_123');

        // Create a pending transaction
        $transaction = Transaction::create([
            'tenant_id' => $this->tenant->id,
            'branch_id' => $this->branch->id,
            'user_id' => $this->adminUser->id,
            'transaction_code' => 'TRX-TEST-XEN-999',
            'status' => 'pending',
            'total' => 25000,
            'type' => 'sale',
        ]);

        $transaction->payments()->create([
            'method' => 'qris_shared',
            'amount' => 25000,
            'reference' => 'qr_mocked_code_9999',
            'payment_data' => [
                'is_shared' => true,
                'gateway' => 'xendit',
                'temp_ref' => 'TMP-9999',
                'admin_fee' => 500
            ]
        ]);

        Http::fake([
            'https://api.xendit.co/transfers' => Http::response([
                'id' => 'trf_mocked_123',
                'status' => 'SUCCESSFUL'
            ], 200)
        ]);

        // Test webhook with correct token
        $response = $this->withHeaders([
            'x-callback-token' => 'xendit_webhook_secret_token'
        ])->postJson('/api/payment/xendit/callback', [
            'event' => 'qr.payment',
            'data' => [
                'id' => 'qrpy_mocked_payment_8888',
                'qr_id' => 'qr_mocked_code_9999',
                'external_id' => 'TMP-9999',
                'status' => 'COMPLETED',
                'amount' => 25500
            ]
        ]);

        $response->assertStatus(200);

        $transaction->refresh();
        $this->assertEquals('completed', $transaction->status);

        $this->tenant->refresh();
        $this->assertEquals(35000, $this->tenant->qris_balance); // 10000 + 25000
    }

    /**
     * Test POS Cashier check status API completes the transaction when QR payment is succeeded on Xendit.
     */
    public function test_check_status_completes_payment()
    {
        $this->withoutExceptionHandling();
        $this->tenant->update([
            'qris_status' => 'approved',
            'xendit_sub_account_id' => 'acc_mocked_xendit_sub_1234',
            'qris_balance' => 10000
        ]);

        SystemSetting::setVal('xendit_master_account_id', 'master_123');

        // Create a pending transaction
        $transaction = Transaction::create([
            'tenant_id' => $this->tenant->id,
            'branch_id' => $this->branch->id,
            'user_id' => $this->adminUser->id,
            'transaction_code' => 'TRX-TEST-XEN-999',
            'status' => 'pending',
            'total' => 25000,
            'type' => 'sale',
        ]);

        $transaction->payments()->create([
            'method' => 'qris_shared',
            'amount' => 25000,
            'reference' => 'qr_mocked_code_9999',
            'payment_data' => [
                'is_shared' => true,
                'gateway' => 'xendit',
                'reference' => 'qr_mocked_code_9999',
                'temp_ref' => 'TMP-9999',
                'admin_fee' => 500
            ]
        ]);

        Http::fake([
            'https://api.xendit.co/qr_codes/qr_mocked_code_9999/payments' => Http::response([
                'data' => [
                    [
                        'id' => 'qrpy_mocked_payment_8888',
                        'status' => 'SUCCEEDED',
                        'amount' => 25500
                    ]
                ]
            ], 200),
            'https://api.xendit.co/transfers' => Http::response([
                'id' => 'trf_mocked_123',
                'status' => 'SUCCESSFUL'
            ], 200)
        ]);

        $response = $this->actingAs($this->adminUser)
            ->getJson("/api/pos/ipaymu/check-status/{$transaction->id}");

        $response->assertStatus(200);
        $response->assertJsonPath('status', 'paid');

        $transaction->refresh();
        $this->assertEquals('completed', $transaction->status);

        $this->tenant->refresh();
        $this->assertEquals(35000, $this->tenant->qris_balance); // 10000 + 25000
    }

    /**
     * Test SuperAdmin withdrawal approval executes Xendit disbursement.
     */
    public function test_withdrawal_approval_creates_disbursement()
    {
        $this->tenant->update([
            'xendit_sub_account_id' => 'acc_mocked_xendit_sub_1234',
            'qris_balance' => 50000
        ]);

        $withdrawal = TenantQrisWithdrawal::create([
            'tenant_id' => $this->tenant->id,
            'amount' => 45000,
            'admin_fee' => 5000,
            'net_amount' => 40000,
            'bank_name' => 'BCA',
            'bank_account_number' => '1234567890',
            'bank_account_name' => 'Budi Santoso',
            'status' => 'pending',
        ]);

        Http::fake([
            'https://api.xendit.co/disbursements' => Http::response([
                'id' => 'disb_mocked_payout_1111',
                'status' => 'PENDING',
                'amount' => 40000
            ], 200),
            'https://api.xendit.co/transfers' => Http::response([
                'id' => 'trf_mocked_fee_1111',
                'status' => 'SUCCESS',
                'amount' => 5000
            ], 200),
        ]);

        $superAdmin = User::create([
            'name' => 'Superadmin',
            'email' => 'superadmin2@test.com',
            'password' => bcrypt('password123'),
            'status' => 'active',
        ]);
        $superAdmin->assignRole('super_admin');

        $response = $this->actingAs($superAdmin)
            ->postJson("/api/super-admin/qris-withdrawals/{$withdrawal->id}/approve");

        $response->assertStatus(200);

        $withdrawal->refresh();
        $this->assertEquals('processing', $withdrawal->status);
        $this->assertEquals('Xendit Disbursement ID: disb_mocked_payout_1111', $withdrawal->payment_receipt);
    }

    /**
     * Test QRIS Status endpoint retrieves and syncs balance from Xendit.
     */
    public function test_get_qris_status_syncs_balance_from_xendit()
    {
        $this->tenant->update([
            'qris_status' => 'approved',
            'xendit_sub_account_id' => 'acc_mocked_xendit_sub_1234',
            'qris_balance' => 10000
        ]);

        Http::fake([
            'https://api.xendit.co/balance?account_type=CASH' => Http::response([
                'balance' => 75000
            ], 200),
            'https://api.xendit.co/balance?account_type=HOLDING' => Http::response([
                'balance' => 20000
            ], 200),
        ]);

        $response = $this->actingAs($this->adminUser)
            ->getJson('/api/admin/qris/status');

        $response->assertStatus(200);
        $response->assertJsonPath('qris_balance', 75000);
        $response->assertJsonPath('pending_balance', 20000);
        $response->assertJsonPath('balance_sync_failed', false);

        $this->tenant->refresh();
        $this->assertEquals(75000, $this->tenant->qris_balance);
    }

    /**
     * Test QRIS Balance History endpoint retrieves transaction list from Xendit.
     */
    public function test_get_qris_balance_history()
    {
        $this->tenant->update([
            'qris_status' => 'approved',
            'xendit_sub_account_id' => 'acc_mocked_xendit_sub_1234',
        ]);

        Http::fake([
            'https://api.xendit.co/transactions?limit=20' => Http::response([
                'data' => [
                    [
                        'id' => 'txn_123',
                        'type' => 'PAYMENT',
                        'amount' => 25000,
                        'status' => 'SUCCESS',
                        'created' => '2026-07-17T12:00:00Z',
                    ]
                ]
            ], 200)
        ]);

        $response = $this->actingAs($this->adminUser)
            ->getJson('/api/admin/qris/balance-history');

        $response->assertStatus(200);
        $response->assertJsonCount(1);
        $response->assertJsonPath('0.id', 'txn_123');
    }

    /**
     * Test QRIS Status endpoint handles Xendit balance API failure gracefully.
     */
    public function test_get_qris_status_handles_balance_sync_failure()
    {
        $this->tenant->update([
            'qris_status' => 'approved',
            'xendit_sub_account_id' => 'acc_mocked_xendit_sub_1234',
            'qris_balance' => 10000
        ]);

        Http::fake([
            'https://api.xendit.co/balance?account_type=CASH' => Http::response([], 403),
            'https://api.xendit.co/balance?account_type=HOLDING' => Http::response([], 403),
        ]);

        $response = $this->actingAs($this->adminUser)
            ->getJson('/api/admin/qris/status');

        $response->assertStatus(200);
        $response->assertJsonPath('qris_balance', 10000); // Retains local database balance
        $response->assertJsonPath('pending_balance', 0);
        $response->assertJsonPath('balance_sync_failed', true);

        $this->tenant->refresh();
        $this->assertEquals(10000, $this->tenant->qris_balance); // Not updated to 0
    }

    /**
     * Test Disbursement webhook callback handles completed transfer successfully.
     */
    public function test_disbursement_callback_handles_completed()
    {
        $withdrawal = TenantQrisWithdrawal::create([
            'tenant_id' => $this->tenant->id,
            'amount' => 50000,
            'admin_fee' => 5000,
            'net_amount' => 45000,
            'bank_name' => 'BCA',
            'bank_account_number' => '1234567890',
            'bank_account_name' => 'Budi Santoso',
            'status' => 'approved',
            'payment_receipt' => 'Xendit Disbursement ID: disb_mocked_111'
        ]);

        $payload = [
            'id' => 'disb_mocked_111',
            'external_id' => 'WD-' . $withdrawal->id . '-123456',
            'amount' => 45000,
            'status' => 'COMPLETED',
            'bank_code' => 'BCA',
            'account_holder_name' => 'Budi Santoso',
        ];

        $response = $this->postJson('/api/payment/xendit/callback', $payload, [
            'x-callback-token' => 'xendit_webhook_secret_token'
        ]);

        $response->assertStatus(200);

        $withdrawal->refresh();
        $this->assertStringContainsString('Callback Processed: Success', $withdrawal->payment_receipt);
    }

    /**
     * Test Disbursement webhook callback handles failed transfer by reverting status and refunding.
     */
    public function test_disbursement_callback_handles_failed()
    {
        $this->tenant->update(['qris_balance' => 10000]);

        $withdrawal = TenantQrisWithdrawal::create([
            'tenant_id' => $this->tenant->id,
            'amount' => 50000,
            'admin_fee' => 5000,
            'net_amount' => 45000,
            'bank_name' => 'BCA',
            'bank_account_number' => '1234567890',
            'bank_account_name' => 'Budi Santoso',
            'status' => 'approved',
            'payment_receipt' => 'Xendit Disbursement ID: disb_mocked_111'
        ]);

        $payload = [
            'id' => 'disb_mocked_111',
            'external_id' => 'WD-' . $withdrawal->id . '-123456',
            'amount' => 45000,
            'status' => 'FAILED',
            'failure_code' => 'INSUFFICIENT_BALANCE',
            'bank_code' => 'BCA',
            'account_holder_name' => 'Budi Santoso',
        ];

        $response = $this->postJson('/api/payment/xendit/callback', $payload, [
            'x-callback-token' => 'xendit_webhook_secret_token'
        ]);

        $response->assertStatus(200);

        $withdrawal->refresh();
        $this->assertEquals('rejected', $withdrawal->status);
        $this->assertStringContainsString('Callback Processed: Failed', $withdrawal->payment_receipt);
        $this->assertStringContainsString('Transfer Gagal: INSUFFICIENT_BALANCE', $withdrawal->rejection_reason);

        $this->tenant->refresh();
        $this->assertEquals(60000, $this->tenant->qris_balance); // Refunded 50000 + 10000 original
    }

    /**
     * Test Bank Validation succeeds when api.co.id returns success.
     */
    public function test_bank_validation_success()
    {
        // Seed API key in System Settings
        SystemSetting::setVal('api_co_id_key', 'test_api_co_id_secret_key');

        Http::fake([
            'https://use.api.co.id/validation/bank*' => Http::response([
                'is_success' => true,
                'message' => 'Success',
                'data' => [
                    'is_valid' => true,
                    'score' => 10.0,
                    'name' => 'Budi Santoso',
                    'message' => 'Validation successful',
                    'note' => ''
                ]
            ], 200)
        ]);

        // Pre-approve tenant
        $this->tenant->update([
            'qris_status' => 'approved',
            'qris_balance' => 50000,
            'withdraw_bank_name' => null, // clear
            'withdraw_bank_account_number' => null,
            'withdraw_bank_account_name' => null,
        ]);

        $response = $this->actingAs($this->adminUser)
            ->postJson('/api/admin/qris/withdraw', [
                'bank_name' => 'BCA',
                'bank_account_number' => '1234567890',
                'bank_account_name' => 'Budi Santoso',
                'amount' => 20000,
            ]);

        $response->assertStatus(200);

        $this->tenant->refresh();
        $this->assertEquals('BCA', $this->tenant->withdraw_bank_name);
        $this->assertEquals('1234567890', $this->tenant->withdraw_bank_account_number);
    }

    /**
     * Test Bank Validation fails when api.co.id returns invalid.
     */
    public function test_bank_validation_failure()
    {
        SystemSetting::setVal('api_co_id_key', 'test_api_co_id_secret_key');

        Http::fake([
            'https://use.api.co.id/validation/bank*' => Http::response([
                'is_success' => true,
                'message' => 'Success',
                'data' => [
                    'is_valid' => false,
                    'score' => 2.0,
                    'name' => null,
                    'message' => 'Account name mismatch',
                    'note' => 'Name was not returned on invalid validation'
                ]
            ], 200)
        ]);

        $this->tenant->update([
            'qris_status' => 'approved',
            'qris_balance' => 50000,
            'withdraw_bank_name' => null,
            'withdraw_bank_account_number' => null,
            'withdraw_bank_account_name' => null,
        ]);

        $response = $this->actingAs($this->adminUser)
            ->postJson('/api/admin/qris/withdraw', [
                'bank_name' => 'BCA',
                'bank_account_number' => '1234567890',
                'bank_account_name' => 'Incorrect Name',
                'amount' => 20000,
            ]);

        $response->assertStatus(422);
        $response->assertJsonFragment([
            'message' => 'Nomor rekening atau nama pemilik rekening tidak cocok dengan data bank.'
        ]);
    }
}
