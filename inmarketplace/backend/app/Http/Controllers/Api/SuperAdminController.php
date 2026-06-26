<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Tenant;
use App\Models\User;
use App\Models\TenantModule;
use App\Models\SystemSetting;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\DB;

class SuperAdminController extends Controller
{
    /**
     * POST /api/superadmin/login
     * Super Admin login.
     */
    public function login(Request $request)
    {
        $request->validate([
            'email'    => 'required|email',
            'password' => 'required|string',
        ]);

        $user = User::where('email', $request->email)->first();

        if (!$user || !Hash::check($request->password, $user->password)) {
            return response()->json([
                'success' => false,
                'message' => 'Email atau password salah.'
            ], 401);
        }

        // Verify that the user is a super admin using direct Spatie check
        $isSuperAdmin = DB::table('model_has_roles')
            ->join('roles', 'model_has_roles.role_id', '=', 'roles.id')
            ->where('model_has_roles.model_type', User::class)
            ->where('model_has_roles.model_id', $user->id)
            ->where('roles.name', 'super_admin')
            ->exists();

        if (!$isSuperAdmin) {
            return response()->json([
                'success' => false,
                'message' => 'Akses ditolak. Akun Anda bukan Super Admin.'
            ], 403);
        }

        $token = $user->createToken('inmarketplace_superadmin_token')->plainTextToken;

        return response()->json([
            'success' => true,
            'message' => 'Berhasil masuk sebagai Super Admin.',
            'token' => $token,
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
            ]
        ]);
    }

    /**
     * GET /api/superadmin/stats
     * Fetch platform statistics.
     */
    public function stats(Request $request)
    {
        $this->checkAccess($request);

        $totalTenants = TenantModule::where('module_key', 'inmarketplace')->count();

        $activeSubscriptions = TenantModule::where('module_key', 'inmarketplace')
            ->where('status', 'active')
            ->count();

        $pendingSubscriptions = TenantModule::where('module_key', 'inmarketplace')
            ->where('status', 'pending')
            ->count();

        $totalRevenue = TenantModule::where('module_key', 'inmarketplace')
            ->where('payment_status', 'paid')
            ->sum('amount');

        return response()->json([
            'success' => true,
            'stats' => [
                'total_tenants' => $totalTenants,
                'active_subscriptions' => $activeSubscriptions,
                'pending_subscriptions' => $pendingSubscriptions,
                'total_revenue' => floatval($totalRevenue),
            ]
        ]);
    }

    /**
     * GET /api/superadmin/tenants
     * List all subscribing tenants.
     */
    public function tenants(Request $request)
    {
        $this->checkAccess($request);

        $tenants = TenantModule::where('module_key', 'inmarketplace')
            ->with('tenant')
            ->latest()
            ->paginate($request->input('per_page', 15));

        return response()->json([
            'success' => true,
            'tenants' => $tenants
        ]);
    }

    /**
     * GET /api/superadmin/subscriptions/pending
     * List pending subscription activation requests.
     */
    public function pendingSubscriptions(Request $request)
    {
        $this->checkAccess($request);

        $subscriptions = TenantModule::where('module_key', 'inmarketplace')
            ->where('status', 'pending')
            ->with('tenant')
            ->latest()
            ->get();

        return response()->json([
            'success' => true,
            'subscriptions' => $subscriptions
        ]);
    }

    /**
     * POST /api/superadmin/subscriptions/{id}/approve
     * Approve manual module subscription payment.
     */
    public function approveSubscription(Request $request, $id)
    {
        $this->checkAccess($request);

        $module = TenantModule::where('module_key', 'inmarketplace')
            ->findOrFail($id);

        if ($module->status === 'active') {
            return response()->json([
                'success' => false,
                'message' => 'Langganan modul ini sudah aktif.'
            ], 422);
        }

        $durationDays = $module->billing_cycle === 'yearly' ? 365 : 30;

        $module->update([
            'status' => 'active',
            'payment_status' => 'paid',
            'payment_channel' => 'manual_approval',
            'expires_at' => now()->addDays($durationDays),
            'paid_at' => now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Langganan modul InMarketplace berhasil di-approve (ACC) secara manual.',
            'module' => $module
        ]);
    }

    /**
     * GET /api/superadmin/pricing
     */
    public function getPricing(Request $request)
    {
        $this->checkAccess($request);

        $priceMonthly = (float) SystemSetting::getVal('inmarketplace_price_monthly', 50000);
        $priceYearly = (float) SystemSetting::getVal('inmarketplace_price_yearly', 500000);

        return response()->json([
            'success' => true,
            'pricing' => [
                'price_monthly' => $priceMonthly,
                'price_yearly' => $priceYearly,
            ]
        ]);
    }

    /**
     * PUT /api/superadmin/pricing
     */
    public function updatePricing(Request $request)
    {
        $this->checkAccess($request);

        $request->validate([
            'price_monthly' => 'required|numeric|min:0',
            'price_yearly'  => 'required|numeric|min:0',
        ]);

        SystemSetting::setVal('inmarketplace_price_monthly', $request->price_monthly);
        SystemSetting::setVal('inmarketplace_price_yearly', $request->price_yearly);

        return response()->json([
            'success' => true,
            'message' => 'Harga langganan InMarketplace berhasil diperbarui.'
        ]);
    }

    /**
     * GET /api/superadmin/settings
     */
    public function getSettings(Request $request)
    {
        $this->checkAccess($request);

        // SuperAdmin settings only contain platform-level configuration.
        // Merchant-specific credentials (Duitku, WhatsApp, TikTok) are managed
        // per-merchant via GET /api/admin/integrations.
        return response()->json([
            'success'  => true,
            'settings' => [
                'platform_name' => SystemSetting::getVal('platform_name', 'InMarketplace'),
                'platform_url'  => SystemSetting::getVal('platform_url', config('app.url')),
                'support_email' => SystemSetting::getVal('support_email', ''),
            ]
        ]);
    }

    /**
     * PUT /api/superadmin/settings
     */
    public function updateSettings(Request $request)
    {
        $this->checkAccess($request);

        $request->validate([
            'platform_name' => 'nullable|string|max:150',
            'platform_url'  => 'nullable|url',
            'support_email' => 'nullable|email',
        ]);

        SystemSetting::setVal('platform_name', $request->input('platform_name', 'InMarketplace'));
        SystemSetting::setVal('platform_url', $request->input('platform_url', config('app.url')));
        SystemSetting::setVal('support_email', $request->input('support_email', ''));

        return response()->json([
            'success' => true,
            'message' => 'Pengaturan platform berhasil diperbarui.',
        ]);
    }

    /**
     * GET /api/superadmin/plans
     */
    public function getPlans(Request $request)
    {
        $this->checkAccess($request);
        $plans = \App\Models\SubscriptionPlan::orderBy('sort_order', 'asc')->get();
        return response()->json($plans);
    }

    /**
     * POST /api/superadmin/plans
     */
    public function createPlan(Request $request)
    {
        $this->checkAccess($request);
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'slug' => 'required|string|unique:subscription_plans,slug|max:255',
            'description' => 'nullable|string',
            'price_monthly' => 'required|numeric|min:0',
            'price_yearly' => 'required|numeric|min:0',
            'max_branches' => 'required|integer|min:1',
            'max_products' => 'required|integer|min:1',
            'has_tiktok_shop' => 'boolean',
            'has_payment_gateway' => 'boolean',
            'has_shipping_rates' => 'boolean',
            'has_wa_notification' => 'boolean',
            'has_custom_domain' => 'boolean',
            'features' => 'nullable|array',
            'is_active' => 'boolean',
            'sort_order' => 'required|integer|min:0',
            'has_trial' => 'boolean',
            'trial_days' => 'nullable|integer|min:0',
        ]);

        $plan = \App\Models\SubscriptionPlan::create($validated);
        return response()->json([
            'success' => true,
            'message' => 'Paket baru berhasil ditambahkan.',
            'plan' => $plan
        ], 201);
    }

    /**
     * PUT /api/superadmin/plans/{id}
     */
    public function updatePlan(Request $request, $id)
    {
        $this->checkAccess($request);
        $plan = \App\Models\SubscriptionPlan::findOrFail($id);

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'slug' => 'required|string|unique:subscription_plans,slug,' . $id . '|max:255',
            'description' => 'nullable|string',
            'price_monthly' => 'required|numeric|min:0',
            'price_yearly' => 'required|numeric|min:0',
            'max_branches' => 'required|integer|min:1',
            'max_products' => 'required|integer|min:1',
            'has_tiktok_shop' => 'boolean',
            'has_payment_gateway' => 'boolean',
            'has_shipping_rates' => 'boolean',
            'has_wa_notification' => 'boolean',
            'has_custom_domain' => 'boolean',
            'features' => 'nullable|array',
            'is_active' => 'boolean',
            'sort_order' => 'required|integer|min:0',
            'has_trial' => 'boolean',
            'trial_days' => 'nullable|integer|min:0',
        ]);

        $plan->update($validated);
        return response()->json([
            'success' => true,
            'message' => 'Paket berhasil diperbarui.',
            'plan' => $plan
        ]);
    }

    /**
     * DELETE /api/superadmin/plans/{id}
     */
    public function deletePlan(Request $request, $id)
    {
        $this->checkAccess($request);
        $plan = \App\Models\SubscriptionPlan::findOrFail($id);

        // Check if plan is used by any tenant module
        $inUse = \App\Models\TenantModule::where('plan_id', $id)->exists();
        if ($inUse) {
            return response()->json([
                'success' => false,
                'message' => 'Gagal menghapus paket. Paket masih digunakan oleh merchant aktif.'
            ], 422);
        }

        $plan->delete();
        return response()->json([
            'success' => true,
            'message' => 'Paket berhasil dihapus.'
        ]);
    }

    /**
     * GET /api/superadmin/users
     * List all subscribing users (integrated & standalone).
     */
    public function getUsers(Request $request)
    {
        $this->checkAccess($request);

        $users = User::whereNotNull('tenant_id')
            ->whereHas('tenant.modules', function ($q) {
                $q->where('module_key', 'inmarketplace');
            })
            ->with(['tenant.modules' => function ($q) {
                $q->where('module_key', 'inmarketplace')->with('plan');
            }])
            ->latest()
            ->paginate($request->input('per_page', 10));

        // Format user list response to include convenient flags
        $users->getCollection()->transform(function ($user) {
            $module = $user->tenant->modules->first(function ($m) {
                return $m->module_key === 'inmarketplace';
            });

            $user->is_standalone = $module && $module->plan_id !== null;
            $user->subscription_type = $user->is_standalone ? 'Standalone (Non-Modul)' : 'InKasir (Modul)';
            $user->module_subscription = $module;
            return $user;
        });

        return response()->json([
            'success' => true,
            'users' => $users
        ]);
    }

    /**
     * GET /api/superadmin/products
     * List all products across all tenants with pagination.
     */
    public function getProducts(Request $request)
    {
        $this->checkAccess($request);

        $query = \App\Models\Product::with(['tenant', 'category'])
            ->latest();

        // Optional search by product name, sku, or tenant name
        if ($request->has('search') && !empty($request->search)) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('sku', 'like', "%{$search}%")
                  ->orWhereHas('tenant', function ($tQ) use ($search) {
                      $tQ->where('name', 'like', "%{$search}%");
                  });
            });
        }

        $products = $query->paginate($request->input('per_page', 10));

        return response()->json([
            'success' => true,
            'products' => $products
        ]);
    }

    /**
     * PUT /api/superadmin/users/{id}
     * Update user details and associated tenant information.
     */
    public function updateUser(Request $request, $id)
    {
        $this->checkAccess($request);

        $user = User::findOrFail($id);

        $validated = $request->validate([
            'name' => 'required|string|max:150',
            'email' => 'required|email|unique:users,email,' . $id,
            'phone' => 'nullable|string|max:20',
            'status' => 'required|in:active,inactive',
            'password' => 'nullable|string|min:6',
            'tenant_name' => 'required|string|max:150',
            'tenant_status' => 'required|in:active,inactive',
        ]);

        DB::transaction(function () use ($user, $validated) {
            $user->name = $validated['name'];
            $user->email = $validated['email'];
            $user->phone = $validated['phone'];
            $user->status = $validated['status'];

            if (!empty($validated['password'])) {
                $user->password = Hash::make($validated['password']);
            }

            $user->save();

            if ($user->tenant_id) {
                $tenant = Tenant::find($user->tenant_id);
                if ($tenant) {
                    $tenant->update([
                        'name' => $validated['tenant_name'],
                        'status' => $validated['tenant_status'],
                    ]);
                }
            }
        });

        return response()->json([
            'success' => true,
            'message' => 'Detail merchant dan user berhasil diperbarui.'
        ]);
    }

    /**
     * PUT /api/superadmin/users/{id}/subscription
     * Update tenant subscription details.
     */
    public function updateUserSubscription(Request $request, $id)
    {
        $this->checkAccess($request);

        $user = User::findOrFail($id);
        
        if (!$user->tenant_id) {
            return response()->json([
                'success' => false,
                'message' => 'User tidak dikaitkan dengan toko/tenant manapun.'
            ], 422);
        }

        $module = TenantModule::where('tenant_id', $user->tenant_id)
            ->where('module_key', 'inmarketplace')
            ->firstOrFail();

        $validated = $request->validate([
            'status' => 'required|in:active,pending,expired,inactive',
            'expires_at' => 'nullable|date',
            'billing_cycle' => 'required|in:monthly,yearly',
            'amount' => 'required|numeric|min:0',
        ]);

        $module->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Detail langganan merchant berhasil diperbarui.'
        ]);
    }

    /**
     * DELETE /api/superadmin/users/{id}
     * Delete user and soft delete associated tenant.
     */
    public function deleteUser(Request $request, $id)
    {
        $this->checkAccess($request);

        $user = User::findOrFail($id);

        if ($user->id === $request->user()->id) {
            return response()->json([
                'success' => false,
                'message' => 'Anda tidak dapat menghapus akun Super Admin Anda sendiri.'
            ], 422);
        }

        DB::transaction(function () use ($user) {
            // Delete roles
            DB::table('model_has_roles')
                ->where('model_id', $user->id)
                ->where('model_type', User::class)
                ->delete();

            // Delete tokens
            $user->tokens()->delete();

            // Delete user
            $user->delete();

            // Soft delete tenant
            if ($user->tenant_id) {
                $tenant = Tenant::find($user->tenant_id);
                if ($tenant) {
                    $tenant->delete();
                }
            }
        });

        return response()->json([
            'success' => true,
            'message' => 'Merchant dan user berhasil dihapus dari sistem.'
        ]);
    }

    /**
     * Helper to verify super admin access for api requests.
     */
    private function checkAccess(Request $request)
    {
        $user = $request->user();
        if (!$user) {
            abort(401, 'Unauthenticated');
        }

        $isSuperAdmin = DB::table('model_has_roles')
            ->join('roles', 'model_has_roles.role_id', '=', 'roles.id')
            ->where('model_has_roles.model_type', User::class)
            ->where('model_has_roles.model_id', $user->id)
            ->where('roles.name', 'super_admin')
            ->exists();

        if (!$isSuperAdmin) {
            abort(403, 'Akses ditolak. Hanya untuk Super Admin.');
        }
    }
}
