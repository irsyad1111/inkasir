<?php
use App\Models\Branch;
use App\Models\SubscriptionPlan;
use App\Models\Tenant;
use App\Models\TenantSubscription;
use App\Models\User;
use App\Models\Product;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class ProductControllerTest extends TestCase
{
    use RefreshDatabase;

    protected Tenant $tenant;
    protected Tenant $otherTenant;
    protected Branch $branch;
    protected User $adminUser;

    protected function setUp(): void
    {
        parent::setUp();

        $this->tenant = Tenant::create([
            'name' => 'Test Tenant',
            'slug' => 'test-tenant',
            'email' => 'tenant@test.com',
            'status' => 'active',
            'settings' => []
        ]);

        $this->otherTenant = Tenant::create([
            'name' => 'Other Tenant',
            'slug' => 'other-tenant',
            'email' => 'other@test.com',
            'status' => 'active',
            'settings' => []
        ]);

        // Create active subscription to bypass EnsureTenantIsActive middleware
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

        $this->branch = Branch::create([
            'tenant_id' => $this->tenant->id,
            'name' => 'Main Branch',
            'code' => 'MB001',
            'is_active' => true,
            'is_main' => true
        ]);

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
    }

    public function test_can_bulk_delete_own_products(): void
    {
        // Create 3 products for this tenant
        $p1 = Product::create([
            'tenant_id' => $this->tenant->id,
            'name' => 'Product 1',
            'base_price' => 1000,
            'sell_price' => 2000,
            'track_stock' => false,
        ]);

        $p2 = Product::create([
            'tenant_id' => $this->tenant->id,
            'name' => 'Product 2',
            'base_price' => 1500,
            'sell_price' => 3000,
            'track_stock' => false,
        ]);

        $p3 = Product::create([
            'tenant_id' => $this->tenant->id,
            'name' => 'Product 3',
            'base_price' => 2000,
            'sell_price' => 4000,
            'track_stock' => false,
        ]);

        $response = $this->actingAs($this->adminUser, 'sanctum')
            ->postJson('/api/admin/products/bulk-delete', [
                'ids' => [$p1->id, $p2->id]
            ]);

        $response->assertStatus(200);
        $response->assertJson(['message' => 'Produk terpilih berhasil dihapus.']);

        // Assert that p1 and p2 are deleted, but p3 still exists
        $this->assertSoftDeleted('products', ['id' => $p1->id]);
        $this->assertSoftDeleted('products', ['id' => $p2->id]);
        $this->assertDatabaseHas('products', ['id' => $p3->id]);
    }

    public function test_cannot_bulk_delete_other_tenant_products(): void
    {
        // Product belonging to our tenant
        $p1 = Product::create([
            'tenant_id' => $this->tenant->id,
            'name' => 'My Product',
            'base_price' => 1000,
            'sell_price' => 2000,
            'track_stock' => false,
        ]);

        // Product belonging to other tenant
        $p2 = Product::create([
            'tenant_id' => $this->otherTenant->id,
            'name' => 'Other Product',
            'base_price' => 1500,
            'sell_price' => 3000,
            'track_stock' => false,
        ]);

        $response = $this->actingAs($this->adminUser, 'sanctum')
            ->postJson('/api/admin/products/bulk-delete', [
                'ids' => [$p1->id, $p2->id]
            ]);

        // Should return 403 Forbidden or validation error
        $response->assertStatus(403);

        // Assert that none were deleted due to transaction / validation error abort
        $this->assertDatabaseHas('products', ['id' => $p1->id]);
        $this->assertDatabaseHas('products', ['id' => $p2->id]);
    }
}
