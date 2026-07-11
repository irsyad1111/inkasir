<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\PersonalFinanceAccount;
use App\Models\PersonalFinanceTransaction;
use App\Models\SubscriptionPlan;
use App\Models\Tenant;
use App\Models\Branch;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PersonalFinanceTest extends TestCase
{
    use RefreshDatabase;

    protected User $user;
    protected SubscriptionPlan $plan;

    protected function setUp(): void
    {
        parent::setUp();

        // Create Tenant with Premium plan (or standard setup)
        $this->plan = SubscriptionPlan::create([
            'name' => 'Premium Pro',
            'slug' => 'premium',
            'description' => 'Premium Plan',
            'price_monthly' => 100000,
            'price_yearly' => 1000000,
            'max_branches' => 10,
            'max_users' => 10,
            'max_products' => 1000,
            'has_personal_finance' => true,
        ]);

        $tenant = Tenant::create([
            'name' => 'Toko Test',
            'slug' => 'toko-test',
            'email' => 'test@toko.com',
            'phone' => '0812345678',
            'plan_id' => $this->plan->id,
            'status' => 'active',
        ]);

        $branch = Branch::create([
            'tenant_id' => $tenant->id,
            'name' => 'Cabang Test',
            'code' => 'TEST',
        ]);

        $this->user = User::create([
            'name' => 'Test User',
            'email' => 'test@user.com',
            'password' => bcrypt('password123'),
            'tenant_id' => $tenant->id,
            'branch_id' => $branch->id,
        ]);
    }

    public function test_can_create_personal_finance_account()
    {
        $response = $this->actingAs($this->user)
            ->postJson('/api/personal-finance/accounts', [
                'name' => 'Dompet Cash',
                'balance' => 100000
            ]);

        $response->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.name', 'Dompet Cash')
            ->assertJsonPath('data.balance', '100000.00');

        $this->assertDatabaseHas('personal_finance_accounts', [
            'user_id' => $this->user->id,
            'name' => 'Dompet Cash',
            'balance' => 100000
        ]);
    }

    public function test_can_record_income_transaction_and_increase_balance()
    {
        $account = PersonalFinanceAccount::create([
            'user_id' => $this->user->id,
            'name' => 'BCA',
            'balance' => 50000
        ]);

        $response = $this->actingAs($this->user)
            ->postJson('/api/personal-finance/transactions', [
                'account_id' => $account->id,
                'type' => 'income',
                'amount' => 20000,
                'category' => 'Gaji',
                'description' => 'Gaji bulanan',
                'transaction_date' => '2026-07-11',
            ]);

        $response->assertStatus(200)
            ->assertJsonPath('success', true);

        $this->assertDatabaseHas('personal_finance_transactions', [
            'user_id' => $this->user->id,
            'account_id' => $account->id,
            'type' => 'income',
            'amount' => 20000,
        ]);

        // Assert balance increased: 50000 + 20000 = 70000
        $this->assertEquals(70000, $account->fresh()->balance);
    }

    public function test_can_record_expense_transaction_and_decrease_balance()
    {
        $account = PersonalFinanceAccount::create([
            'user_id' => $this->user->id,
            'name' => 'Gopay',
            'balance' => 150000
        ]);

        $response = $this->actingAs($this->user)
            ->postJson('/api/personal-finance/transactions', [
                'account_id' => $account->id,
                'type' => 'expense',
                'amount' => 35000,
                'category' => 'Makanan',
                'description' => 'Beli nasi goreng',
                'transaction_date' => '2026-07-11',
            ]);

        $response->assertStatus(200)
            ->assertJsonPath('success', true);

        // Assert balance decreased: 150000 - 35000 = 115000
        $this->assertEquals(115000, $account->fresh()->balance);
    }

    public function test_can_retrieve_summary()
    {
        $account1 = PersonalFinanceAccount::create([
            'user_id' => $this->user->id,
            'name' => 'Dompet',
            'balance' => 30000
        ]);

        $account2 = PersonalFinanceAccount::create([
            'user_id' => $this->user->id,
            'name' => 'BCA',
            'balance' => 70000
        ]);

        // Record some transactions in current month
        PersonalFinanceTransaction::create([
            'user_id' => $this->user->id,
            'account_id' => $account1->id,
            'type' => 'income',
            'amount' => 15000,
            'category' => 'Gaji',
            'transaction_date' => now()->toDateString(),
        ]);

        PersonalFinanceTransaction::create([
            'user_id' => $this->user->id,
            'account_id' => $account2->id,
            'type' => 'expense',
            'amount' => 5000,
            'category' => 'Hiburan',
            'transaction_date' => now()->toDateString(),
        ]);

        $response = $this->actingAs($this->user)
            ->getJson('/api/personal-finance/summary');

        $response->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.total_balance', 100000)
            ->assertSee('monthly_income')
            ->assertSee('monthly_expense')
            ->assertJsonCount(2, 'data.accounts');
    }

    public function test_can_delete_transaction_and_revert_balance()
    {
        $account = PersonalFinanceAccount::create([
            'user_id' => $this->user->id,
            'name' => 'BCA',
            'balance' => 90000 // Balance after the expense
        ]);

        $transaction = PersonalFinanceTransaction::create([
            'user_id' => $this->user->id,
            'account_id' => $account->id,
            'type' => 'expense',
            'amount' => 10000,
            'category' => 'Makanan',
            'transaction_date' => '2026-07-11',
        ]);

        $response = $this->actingAs($this->user)
            ->deleteJson("/api/personal-finance/transactions/{$transaction->id}");

        $response->assertStatus(200)
            ->assertJsonPath('success', true);

        // Assert transaction soft deleted
        $this->assertSoftDeleted('personal_finance_transactions', [
            'id' => $transaction->id
        ]);

        // Assert balance reverted: 90000 + 10000 = 100000
        $this->assertEquals(100000, $account->fresh()->balance);
    }
}
