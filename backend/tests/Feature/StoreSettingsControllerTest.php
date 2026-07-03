<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\SubscriptionPlan;
use App\Models\Tenant;
use App\Models\TenantSubscription;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class StoreSettingsControllerTest extends TestCase
{
    use RefreshDatabase;

    protected Tenant $tenant;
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

    public function test_can_save_duitku_settings(): void
    {
        $response = $this->actingAs($this->adminUser, 'sanctum')
            ->putJson('/api/admin/store-settings', [
                'name' => 'Updated Tenant Name',
                'settings' => [
                    'payment_duitku_merchant_code' => 'MEMBER_CODE_123',
                    'payment_duitku_api_key' => 'API_KEY_DUITKU_XYZ',
                    'payment_duitku_sandbox' => false,
                    'payment_ipaymu_active' => true
                ]
            ]);

        $response->assertStatus(200);

        // Refresh tenant from database
        $this->tenant->refresh();

        $settings = $this->tenant->settings;
        $this->assertEquals('MEMBER_CODE_123', $settings['payment_duitku_merchant_code']);
        $this->assertEquals('API_KEY_DUITKU_XYZ', $settings['payment_duitku_api_key']);
        $this->assertFalse($settings['payment_duitku_sandbox']);
        $this->assertTrue($settings['payment_ipaymu_active']);
    }

    public function test_can_save_print_toggle_settings(): void
    {
        $response = $this->actingAs($this->adminUser, 'sanctum')
            ->putJson('/api/admin/store-settings', [
                'settings' => [
                    'print_receipt' => false,
                    'print_queue' => false,
                    'print_kitchen' => false,
                ]
            ]);

        $response->assertStatus(200);

        // Refresh tenant from database
        $this->tenant->refresh();

        $settings = $this->tenant->settings;
        $this->assertFalse($settings['print_receipt']);
        $this->assertFalse($settings['print_queue']);
        $this->assertFalse($settings['print_kitchen']);
    }

    public function test_can_save_cashier_theme_settings(): void
    {
        $response = $this->actingAs($this->adminUser, 'sanctum')
            ->putJson('/api/admin/store-settings', [
                'settings' => [
                    'kasir_primary_color' => '#10B981',
                    'kasir_bg_color' => '#F3F4F6',
                    'kasir_product_layout' => 'list',
                    'kasir_card_size' => 'small',
                    'kasir_show_product_image' => false,
                    'kasir_button_style' => 'rounded',
                    'kasir_show_cashier_name' => false,
                    'kasir_theme_mode' => 'dark',
                ]
            ]);

        $response->assertStatus(200);

        // Refresh tenant from database
        $this->tenant->refresh();

        $settings = $this->tenant->settings;
        $this->assertEquals('#10B981', $settings['kasir_primary_color']);
        $this->assertEquals('#F3F4F6', $settings['kasir_bg_color']);
        $this->assertEquals('list', $settings['kasir_product_layout']);
        $this->assertEquals('small', $settings['kasir_card_size']);
        $this->assertFalse($settings['kasir_show_product_image']);
        $this->assertEquals('rounded', $settings['kasir_button_style']);
        $this->assertFalse($settings['kasir_show_cashier_name']);
        $this->assertEquals('dark', $settings['kasir_theme_mode']);
    }
}
