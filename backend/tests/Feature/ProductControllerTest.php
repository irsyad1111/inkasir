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

    public function test_cannot_create_bundle_product_if_not_supported_by_plan(): void
    {
        // Get the current subscription plan of tenant
        $activeSub = TenantSubscription::where('tenant_id', $this->tenant->id)->first();
        $plan = $activeSub->plan;
        
        // Disable bundling on plan
        $plan->update(['has_product_bundling' => false]);

        $response = $this->actingAs($this->adminUser, 'sanctum')
            ->postJson('/api/admin/products', [
                'name' => 'Bundle Paket Hemat',
                'base_price' => 10000,
                'sell_price' => 15000,
                'is_bundle' => true,
                'bundle_items' => [
                    [
                        'child_product_id' => 1,
                        'quantity' => 2,
                    ]
                ]
            ]);

        $response->assertStatus(422);
        $response->assertJsonFragment([
            'message' => 'Fitur produk bundling tidak tersedia pada paket lisensi Anda. Silakan upgrade lisensi Anda.'
        ]);
    }

    public function test_can_create_bundle_product_if_supported_by_plan(): void
    {
        // Create a child product first so exists check passes
        $child = Product::create([
            'tenant_id' => $this->tenant->id,
            'name' => 'Child Product',
            'base_price' => 5000,
            'sell_price' => 8000,
            'track_stock' => false,
        ]);

        // Get the current subscription plan of tenant
        $activeSub = TenantSubscription::where('tenant_id', $this->tenant->id)->first();
        $plan = $activeSub->plan;
        
        // Enable bundling on plan
        $plan->update(['has_product_bundling' => true]);

        $response = $this->actingAs($this->adminUser, 'sanctum')
            ->postJson('/api/admin/products', [
                'name' => 'Bundle Paket Hemat',
                'base_price' => 10000,
                'sell_price' => 15000,
                'is_bundle' => true,
                'bundle_items' => [
                    [
                        'child_product_id' => $child->id,
                        'quantity' => 2,
                    ]
                ]
            ]);

        $response->assertStatus(201);
        $this->assertDatabaseHas('products', [
            'name' => 'Bundle Paket Hemat',
            'is_bundle' => true,
        ]);
    }

    public function test_can_search_products_filtered_by_category(): void
    {
        $cat1 = \App\Models\Category::create([
            'tenant_id' => $this->tenant->id,
            'name' => 'Minuman',
            'slug' => 'minuman',
        ]);
        $cat2 = \App\Models\Category::create([
            'tenant_id' => $this->tenant->id,
            'name' => 'Makanan',
            'slug' => 'makanan',
        ]);

        $p1 = Product::create([
            'tenant_id' => $this->tenant->id,
            'category_id' => $cat1->id,
            'name' => 'Es Teh Manis',
            'base_price' => 1000,
            'sell_price' => 5000,
            'is_active' => true,
        ]);

        $p2 = Product::create([
            'tenant_id' => $this->tenant->id,
            'category_id' => $cat2->id,
            'name' => 'Nasi Goreng',
            'base_price' => 5000,
            'sell_price' => 15000,
            'is_active' => true,
        ]);

        $response = $this->actingAs($this->adminUser, 'sanctum')
            ->getJson("/api/pos/products/search?category_id={$cat1->id}");

        $response->assertStatus(200);
        $data = $response->json();
        $this->assertCount(1, $data);
        $this->assertEquals($p1->id, $data[0]['id']);
        $this->assertEquals($cat1->id, $data[0]['category_id']);
    }

    public function test_ai_scan_product_requires_image(): void
    {
        $response = $this->actingAs($this->adminUser, 'sanctum')
            ->postJson('/api/admin/products/ai-scan', []);

        $response->assertStatus(422);
    }
}
