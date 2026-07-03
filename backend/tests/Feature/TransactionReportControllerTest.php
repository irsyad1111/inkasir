<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\SubscriptionPlan;
use App\Models\Tenant;
use App\Models\TenantSubscription;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class TransactionReportControllerTest extends TestCase
{
    use RefreshDatabase;

    protected Tenant $tenant;
    protected Branch $branch;
    protected User $adminUser;
    protected Transaction $saleTx;
    protected Transaction $ppobTx;

    protected function setUp(): void
    {
        parent::setUp();

        // 1. Create Tenant
        $this->tenant = Tenant::create([
            'name' => 'Test Tenant Reports',
            'slug' => 'test-tenant-reports',
            'email' => 'tenant-reports@test.com',
            'status' => 'active',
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
            'name' => 'Main Branch',
            'code' => 'MB001',
            'is_active' => true,
            'is_main' => true
        ]);

        // 3. Create Admin User
        $this->adminUser = User::create([
            'name' => 'Admin User',
            'email' => 'admin@test.com',
            'password' => Hash::make('password'),
            'tenant_id' => $this->tenant->id,
            'branch_id' => $this->branch->id,
            'username' => 'adminuser',
            'status' => 'active'
        ]);

        \Spatie\Permission\Models\Role::firstOrCreate(['name' => 'admin', 'guard_name' => 'web']);
        $this->adminUser->assignRole('admin');

        // 4. Create Sale Transaction
        $this->saleTx = Transaction::create([
            'tenant_id' => $this->tenant->id,
            'branch_id' => $this->branch->id,
            'user_id' => $this->adminUser->id,
            'transaction_code' => 'TX-SALE-001',
            'type' => 'sale',
            'total' => 10000,
            'status' => 'completed',
            'created_at' => now(),
        ]);

        // 5. Create PPOB Transaction
        $this->ppobTx = Transaction::create([
            'tenant_id' => $this->tenant->id,
            'branch_id' => $this->branch->id,
            'user_id' => $this->adminUser->id,
            'transaction_code' => 'TX-PPOB-001',
            'type' => 'ppob',
            'total' => 15000,
            'status' => 'completed',
            'created_at' => now(),
        ]);
    }

    /**
     * Test report returns both transactions if no filter applied.
     */
    public function test_get_all_transactions_no_filter(): void
    {
        $response = $this->actingAs($this->adminUser, 'sanctum')
            ->getJson('/api/admin/reports/transactions');

        $response->assertStatus(200);
        $data = $response->json('data');
        $this->assertCount(2, $data);
    }

    /**
     * Test report returns only cashier (type != ppob) transactions when transaction_type=cashier.
     */
    public function test_filter_by_cashier_type(): void
    {
        $response = $this->actingAs($this->adminUser, 'sanctum')
            ->getJson('/api/admin/reports/transactions?transaction_type=cashier');

        $response->assertStatus(200);
        $data = $response->json('data');
        $this->assertCount(1, $data);
        $this->assertEquals('TX-SALE-001', $data[0]['transaction_code']);
    }

    /**
     * Test report returns only PPOB transactions when transaction_type=ppob.
     */
    public function test_filter_by_ppob_type(): void
    {
        $response = $this->actingAs($this->adminUser, 'sanctum')
            ->getJson('/api/admin/reports/transactions?transaction_type=ppob');

        $response->assertStatus(200);
        $data = $response->json('data');
        $this->assertCount(1, $data);
        $this->assertEquals('TX-PPOB-001', $data[0]['transaction_code']);
    }

    /**
     * Test report summary calculates total_ppob_revenue and total_ppob_transactions.
     */
    public function test_summary_calculates_ppob_metrics(): void
    {
        $response = $this->actingAs($this->adminUser, 'sanctum')
            ->getJson('/api/admin/reports/transactions/summary');

        $response->assertStatus(200)
            ->assertJson([
                'total_revenue' => 25000,
                'total_transactions' => 2,
                'total_ppob_revenue' => 15000,
                'total_ppob_transactions' => 1
            ]);
    }

    /**
     * Test getting offline sync history logs.
     */
    public function test_get_offline_sync_history(): void
    {
        // Insert a record into offline_sync_queues
        \Illuminate\Support\Facades\DB::table('offline_sync_queues')->insert([
            'tenant_id' => $this->tenant->id,
            'branch_id' => $this->branch->id,
            'device_id' => 'mobile-test',
            'local_id' => 'OFFLINE-123',
            'payload' => json_encode(['total' => 100]),
            'status' => 'synced',
            'synced_at' => now(),
            'created_at' => now(),
            'updated_at' => now()
        ]);

        $response = $this->actingAs($this->adminUser, 'sanctum')
            ->getJson('/api/admin/reports/offline-sync');

        $response->assertStatus(200);
        $data = $response->json('data');
        $this->assertCount(1, $data);
        $this->assertEquals('OFFLINE-123', $data[0]['local_id']);
        $this->assertEquals('Main Branch', $data[0]['branch_name']);
    }

    /**
     * Test filtering offline sync logs by status.
     */
    public function test_filter_offline_sync_by_status(): void
    {
        \Illuminate\Support\Facades\DB::table('offline_sync_queues')->insert([
            [
                'tenant_id' => $this->tenant->id,
                'branch_id' => $this->branch->id,
                'device_id' => 'mobile-test',
                'local_id' => 'OFFLINE-111',
                'payload' => json_encode(['total' => 100]),
                'status' => 'synced',
                'synced_at' => now(),
                'created_at' => now(),
                'updated_at' => now()
            ],
            [
                'tenant_id' => $this->tenant->id,
                'branch_id' => $this->branch->id,
                'device_id' => 'mobile-test',
                'local_id' => 'OFFLINE-222',
                'payload' => json_encode(['total' => 200]),
                'status' => 'failed',
                'synced_at' => null,
                'created_at' => now(),
                'updated_at' => now()
            ]
        ]);

        // Filter only synced
        $response = $this->actingAs($this->adminUser, 'sanctum')
            ->getJson('/api/admin/reports/offline-sync?status=synced');

        $response->assertStatus(200);
        $data = $response->json('data');
        $this->assertCount(1, $data);
        $this->assertEquals('OFFLINE-111', $data[0]['local_id']);

        // Filter only failed
        $response = $this->actingAs($this->adminUser, 'sanctum')
            ->getJson('/api/admin/reports/offline-sync?status=failed');

        $response->assertStatus(200);
        $data = $response->json('data');
        $this->assertCount(1, $data);
        $this->assertEquals('OFFLINE-222', $data[0]['local_id']);
    }
}
