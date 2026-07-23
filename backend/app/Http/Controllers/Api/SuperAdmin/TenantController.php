<?php

namespace App\Http\Controllers\Api\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\{Tenant, SubscriptionPlan, TenantSubscription, Coupon};
use App\Services\TripayService;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class TenantController extends Controller
{
    public function index(Request $request)
    {
        $tenants = Tenant::with('activeSubscription.plan')
            ->when($request->search, function($q) use ($request) {
                $q->where(function($sub) use ($request) {
                    $sub->where('name', 'like', "%{$request->search}%")
                        ->orWhere('email', 'like', "%{$request->search}%");
                });
            })
            ->when($request->status, fn($q) => $q->where('status', $request->status))
            ->latest()->paginate($request->per_page ?? 15);

        return response()->json($tenants);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'name'     => 'required|string|max:100',
            'email'    => 'required|email|unique:tenants|unique:users',
            'phone'    => 'nullable|string|max:20',
            'address'  => 'nullable|string',
            'city'     => 'nullable|string|max:100',
            'province' => 'nullable|string|max:100',
            'plan_id'  => 'required|exists:subscription_plans,id',
            'billing_cycle' => 'required|in:monthly,yearly',
        ]);

        $tenant = \Illuminate\Support\Facades\DB::transaction(function () use ($data) {
            $tenant = Tenant::create(array_merge($data, [
                'slug'   => Str::slug($data['name']) . '-' . Str::random(4),
                'status' => 'trial',
            ]));

            // Buat subscription trial 14 hari
            $plan = SubscriptionPlan::find($data['plan_id']);
            TenantSubscription::create([
                'tenant_id'    => $tenant->id,
                'plan_id'      => $plan->id,
                'billing_cycle'=> $data['billing_cycle'],
                'amount'       => $data['billing_cycle'] === 'monthly' ? $plan->price_monthly : $plan->price_yearly,
                'final_amount' => 0,
                'start_date'   => now(),
                'end_date'     => now()->addDays(14),
                'status'       => 'active',
                'payment_status'=> 'paid',
            ]);

            // Buat branch utama
            $branch = $tenant->branches()->create([
                'name'    => $data['name'],
                'code'    => 'MAIN',
                'is_main' => true,
                'is_active'=> true,
            ]);

            // Buat User Admin Utama untuk Tenant ini
            $user = \App\Models\User::create([
                'tenant_id' => $tenant->id,
                'branch_id' => $branch->id,
                'name'      => $data['name'] . ' Admin',
                'email'     => $data['email'],
                'password'  => bcrypt('password123'), // Default password
                'status'    => 'active',
            ]);

            if (method_exists($user, 'assignRole')) {
                $user->assignRole('admin');
            } else {
                \Illuminate\Support\Facades\DB::table('model_has_roles')->insert([
                    'role_id'    => \Illuminate\Support\Facades\DB::table('roles')->where('name', 'admin')->value('id'),
                    'model_type' => \App\Models\User::class,
                    'model_id'   => $user->id,
                ]);
            }

            return $tenant;
        });

        return response()->json(['message' => 'Tenant berhasil dibuat.', 'tenant' => $tenant->load('activeSubscription.plan')], 201);
    }

    public function show(Tenant $tenant)
    {
        $tenant->load(['activeSubscription.plan', 'branches', 'subscriptions.plan']);
        
        $trxQuery = $tenant->transactions()->where('type', 'sale')->where('status', 'completed');
        
        $totalCount = $trxQuery->count();
        $totalRevenue = (float) $trxQuery->sum('total');
        $totalDiscount = (float) $trxQuery->sum('discount_amount');
        $totalTax = (float) $trxQuery->sum('tax_amount');
        $totalService = (float) $trxQuery->sum('service_charge');
        $avgValue = $totalCount > 0 ? (float) ($totalRevenue / $totalCount) : 0.0;
        
        // Calculate daily averages
        $daysSinceCreated = now()->diffInDays($tenant->created_at);
        $days = $daysSinceCreated > 0 ? (int) $daysSinceCreated : 1;
        $dailyRevenueAvg = (float) ($totalRevenue / $days);
        $dailyTrxCountAvg = (float) ($totalCount / $days);
        
        // Grouped count & sum from TransactionPayment
        $paymentStats = \App\Models\TransactionPayment::whereHas('transaction', function ($q) use ($tenant) {
            $q->where('tenant_id', $tenant->id)->where('type', 'sale')->where('status', 'completed');
        })
        ->select('method', \DB::raw('count(*) as count'), \DB::raw('sum(amount) as total_amount'))
        ->groupBy('method')
        ->get();
        
        // Recent 10 transactions
        $recentTransactions = $tenant->transactions()
            ->with(['cashier:id,name', 'member:id,name'])
            ->latest()
            ->take(10)
            ->get();
            
        $tenant->setAttribute('total_transactions_count', $totalCount);
        $tenant->setAttribute('total_transactions_revenue', $totalRevenue);
        $tenant->setAttribute('total_transactions_discount', $totalDiscount);
        $tenant->setAttribute('total_transactions_tax', $totalTax);
        $tenant->setAttribute('total_transactions_service', $totalService);
        $tenant->setAttribute('average_transaction_value', $avgValue);
        
        $tenant->setAttribute('average_daily_revenue', $dailyRevenueAvg);
        $tenant->setAttribute('average_daily_transactions', $dailyTrxCountAvg);
        
        $tenant->setAttribute('payment_method_stats', $paymentStats);
        $tenant->setAttribute('recent_transactions', $recentTransactions);
        
        return response()->json($tenant);
    }

    public function update(Request $request, Tenant $tenant)
    {
        $data = $request->validate([
            'name'     => 'sometimes|string|max:100',
            'phone'    => 'nullable|string|max:20',
            'address'  => 'nullable|string',
            'status'   => 'sometimes|in:trial,active,suspended,expired',
            'settings' => 'nullable|array',
        ]);
        $tenant->update($data);
        return response()->json(['message' => 'Tenant diperbarui.', 'tenant' => $tenant]);
    }

    public function destroy(Tenant $tenant)
    {
        $tenant->delete();
        return response()->json(['message' => 'Tenant dihapus.']);
    }

    public function stats()
    {
        $totalTenants = Tenant::count();
        $activeTenants = Tenant::where('status', 'active')->count();
        $trialTenants = Tenant::where('status', 'trial')->count();
        $suspendedTenants = Tenant::where('status', 'suspended')->count();
        $expiredTenants = Tenant::where('status', 'expired')->count();

        $mrr = (float) TenantSubscription::where('status', 'active')
            ->where('billing_cycle', 'monthly')->sum('final_amount');
        $arr = (float) TenantSubscription::where('status', 'active')
            ->where('billing_cycle', 'yearly')->sum('final_amount');

        $expiringSoon = TenantSubscription::where('status', 'active')
            ->whereBetween('end_date', [now(), now()->addDays(7)])->count();

        // 1. Monthly Registration Trend (Last 6 Months)
        $registrationTrend = [];
        for ($i = 5; $i >= 0; $i--) {
            $month = now()->subMonths($i);
            $count = Tenant::whereYear('created_at', $month->year)
                ->whereMonth('created_at', $month->month)
                ->count();
            $registrationTrend[] = [
                'month' => $month->format('M Y'),
                'count' => $count,
            ];
        }

        // 2. Subscription Revenue Trend (Last 6 Months)
        $revenueTrend = [];
        for ($i = 5; $i >= 0; $i--) {
            $month = now()->subMonths($i);
            $sum = (float) TenantSubscription::where('payment_status', 'paid')
                ->whereYear('paid_at', $month->year)
                ->whereMonth('paid_at', $month->month)
                ->sum('final_amount');
            $revenueTrend[] = [
                'month' => $month->format('M Y'),
                'revenue' => $sum,
            ];
        }

        // 3. Plan Distribution
        $planDistribution = \App\Models\SubscriptionPlan::withCount(['subscriptions' => function($q) {
            $q->where('status', 'active');
        }])->get()->map(function($plan) {
            return [
                'name' => $plan->name,
                'count' => $plan->subscriptions_count,
            ];
        });

        // 4. Platform GMV Total (All completed sales)
        $platformGmv = (float) \App\Models\Transaction::where('type', 'sale')
            ->where('status', 'completed')
            ->sum('total');

        // 5. Total Transactions Count
        $totalTransactionsCount = \App\Models\Transaction::where('type', 'sale')
            ->where('status', 'completed')
            ->count();

        // 6. Top 5 Merchants by GMV
        $topMerchants = Tenant::select('tenants.id', 'tenants.name', 'tenants.email')
            ->withCount(['transactions as total_sales' => function($q) {
                $q->where('type', 'sale')->where('status', 'completed');
            }])
            ->withSum(['transactions as total_gmv' => function($q) {
                $q->where('type', 'sale')->where('status', 'completed');
            }], 'total')
            ->orderByDesc('total_gmv')
            ->limit(5)
            ->get();

        return response()->json([
            'total_tenants' => $totalTenants,
            'active' => $activeTenants,
            'trial' => $trialTenants,
            'suspended' => $suspendedTenants,
            'expired' => $expiredTenants,
            'mrr' => $mrr,
            'arr' => $arr,
            'expiring_soon' => $expiringSoon,
            'platform_gmv' => $platformGmv,
            'total_transactions_count' => $totalTransactionsCount,
            'registration_trend' => $registrationTrend,
            'revenue_trend' => $revenueTrend,
            'plan_distribution' => $planDistribution,
            'top_merchants' => $topMerchants,
        ]);
    }

    public function resetPassword(Request $request, Tenant $tenant)
    {
        $data = $request->validate([
            'password' => 'required|string|min:6',
        ]);

        // Find primary admin user of this tenant (matching the tenant's email)
        $user = \App\Models\User::where('tenant_id', $tenant->id)
            ->where('email', $tenant->email)
            ->first();

        // If not found by email, find any user with role 'admin' for this tenant
        if (!$user) {
            $user = \App\Models\User::where('tenant_id', $tenant->id)
                ->whereHas('roles', fn($q) => $q->where('name', 'admin'))
                ->first();
        }

        if (!$user) {
            return response()->json(['message' => 'User admin toko tidak ditemukan.'], 404);
        }

        $user->update([
            'password' => bcrypt($data['password']),
        ]);

        return response()->json(['message' => 'Password admin toko berhasil direset.']);
    }

    public function impersonate(Tenant $tenant)
    {
        // Find primary admin user of this tenant (matching the tenant's email)
        $user = \App\Models\User::where('tenant_id', $tenant->id)
            ->where('email', $tenant->email)
            ->first();

        // Fallback: If still not found, get any user associated with this tenant
        if (!$user) {
            $user = \App\Models\User::where('tenant_id', $tenant->id)->first();
        }

        // Self-healing: If the tenant has absolutely no users (due to duplicate email issues in the past),
        // automatically create a default admin user on the fly.
        if (!$user) {
            $email = $tenant->email;
            if (\App\Models\User::where('email', $email)->exists()) {
                $email = 'admin_' . $tenant->id . '_' . Str::random(4) . '@pos-system.id';
            }

            $branch = $tenant->branches()->first();
            if (!$branch) {
                $branch = $tenant->branches()->create([
                    'name'    => $tenant->name,
                    'code'    => 'MAIN',
                    'is_main' => true,
                    'is_active'=> true,
                ]);
            }

            $user = \App\Models\User::create([
                'tenant_id' => $tenant->id,
                'branch_id' => $branch->id,
                'name'      => $tenant->name . ' Admin',
                'email'     => $email,
                'password'  => bcrypt('password123'),
                'status'    => 'active',
            ]);

            if (method_exists($user, 'assignRole')) {
                $user->assignRole('admin');
            } else {
                \Illuminate\Support\Facades\DB::table('model_has_roles')->insert([
                    'role_id'    => \Illuminate\Support\Facades\DB::table('roles')->where('name', 'admin')->value('id'),
                    'model_type' => \App\Models\User::class,
                    'model_id'   => $user->id,
                ]);
            }
        }

        if (!$user) {
            return response()->json(['message' => 'User admin toko tidak ditemukan untuk toko ini.'], 404);
        }

        // Generate Sanctum token for this user
        $token = $user->createToken('impersonated-session', ['tenant'])->plainTextToken;

        return response()->json([
            'token' => $token,
            'user'  => [
                'id'         => $user->id,
                'name'       => $user->name,
                'email'      => $user->email,
                'username'   => $user->username,
                'photo'      => $user->photo,
                'roles'      => $user->getRoleNames(),
                'permissions'=> $user->custom_permissions ?? $user->getAllPermissions()->pluck('name'),
                'tenant'     => $user->tenant ? [
                    'id'     => $user->tenant->id,
                    'name'   => $user->tenant->name,
                    'logo'   => $user->tenant->logo,
                    'status' => $user->tenant->status,
                ] : null,
                'branch' => $user->branch ? [
                    'id'   => $user->branch->id,
                    'name' => $user->branch->name,
                ] : null,
            ],
        ]);
    }

    public function products(Request $request, Tenant $tenant)
    {
        $products = \App\Models\Product::with(['category', 'unit'])
            ->where('tenant_id', $tenant->id)
            ->when($request->search, fn($q) => $q->where('name', 'like', "%{$request->search}%")
                ->orWhere('sku', 'like', "%{$request->search}%")
                ->orWhere('barcode', 'like', "%{$request->search}%"))
            ->latest()
            ->paginate($request->per_page ?? 15);

        return response()->json($products);
    }

    public function allProducts(Request $request)
    {
        $products = \App\Models\Product::with(['tenant', 'category', 'unit'])
            ->when($request->search, function($q) use ($request) {
                $q->where('name', 'like', "%{$request->search}%")
                    ->orWhere('sku', 'like', "%{$request->search}%")
                    ->orWhere('barcode', 'like', "%{$request->search}%")
                    ->orWhereHas('tenant', fn($t) => $t->where('name', 'like', "%{$request->search}%"));
            })
            ->latest()
            ->paginate($request->per_page ?? 15);

        return response()->json($products);
    }
}
