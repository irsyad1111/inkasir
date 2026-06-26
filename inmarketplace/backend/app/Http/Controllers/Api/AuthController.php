<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Tenant;
use App\Models\User;
use App\Models\Branch;
use App\Models\TenantModule;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class AuthController extends Controller
{
    /**
     * POST /api/auth/register
     * Register a new standalone tenant & admin user.
     * Automatically sets up a 30-day trial of InMarketplace.
     */
    public function register(Request $request)
    {
        $request->validate([
            'tenant_name'  => 'required|string|max:150',
            'tenant_slug'  => 'required|string|unique:tenants,slug|max:150',
            'owner_name'   => 'required|string|max:150',
            'email'        => 'required|email|unique:users,email|max:150',
            'password'     => 'required|string|min:6',
            'phone'        => 'nullable|string|max:20',
            'plan_id'      => 'required|exists:subscription_plans,id',
        ]);

        try {
            return DB::transaction(function () use ($request) {
                // 1. Create Tenant
                $tenant = Tenant::create([
                    'name' => $request->tenant_name,
                    'slug' => Str::slug($request->tenant_slug),
                    'email' => $request->email,
                    'phone' => $request->phone,
                    'status' => 'active',
                ]);

                // 2. Create Default Main Branch
                $branch = Branch::create([
                    'tenant_id' => $tenant->id,
                    'name' => 'Cabang Utama',
                    'code' => 'MAIN-' . strtoupper(Str::random(4)),
                    'address' => 'Indonesia',
                    'is_main' => true,
                    'is_active' => true,
                ]);

                // 3. Create Admin User
                $user = User::create([
                    'tenant_id' => $tenant->id,
                    'branch_id' => $branch->id,
                    'name' => $request->owner_name,
                    'email' => $request->email,
                    'password' => Hash::make($request->password),
                    'username' => strstr($request->email, '@', true) . '-' . rand(100, 999),
                    'phone' => $request->phone,
                    'status' => 'active',
                ]);

                // 4. Map Spatie Admin Role (Direct DB mapping)
                $role = DB::table('roles')->where('name', 'admin')->first();
                if ($role) {
                    DB::table('model_has_roles')->insert([
                        'role_id' => $role->id,
                        'model_type' => User::class,
                        'model_id' => $user->id
                    ]);
                }

                // 5. Fetch selected plan
                $plan = \App\Models\SubscriptionPlan::findOrFail($request->plan_id);

                // Determine if this plan has a trial or is free (amount = 0)
                $isFreeOrTrial = $plan->price_monthly == 0 || $plan->has_trial;

                $durationDays = 30;
                if ($isFreeOrTrial && $plan->has_trial) {
                    $durationDays = $plan->trial_days;
                }

                TenantModule::create([
                    'tenant_id' => $tenant->id,
                    'plan_id' => $plan->id,
                    'module_key' => 'inmarketplace',
                    'status' => $isFreeOrTrial ? 'active' : 'pending',
                    'billing_cycle' => 'monthly',
                    'amount' => $plan->price_monthly,
                    'final_amount' => $plan->price_monthly,
                    'payment_status' => $isFreeOrTrial ? 'paid' : 'unpaid',
                    'payment_ref' => ($isFreeOrTrial ? 'FREE-' : 'BILL-') . $tenant->id . '-' . time(),
                    'expires_at' => $isFreeOrTrial ? now()->addDays($durationDays) : null,
                    'paid_at' => $isFreeOrTrial ? now() : null,
                ]);

                // 6. Generate access token
                $token = $user->createToken('inmarketplace_auth_token')->plainTextToken;

                return response()->json([
                    'success' => true,
                    'message' => 'Pendaftaran berhasil. Selamat datang di InMarketplace!',
                    'token' => $token,
                    'user' => [
                        'id' => $user->id,
                        'name' => $user->name,
                        'email' => $user->email,
                    ],
                    'tenant' => [
                        'id' => $tenant->id,
                        'name' => $tenant->name,
                        'slug' => $tenant->slug,
                    ]
                ], 201);
            });
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Terjadi kesalahan saat pendaftaran: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * POST /api/auth/login
     * Log in a merchant/admin user.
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

        // Verify roles (must be admin, manager, or super_admin)
        $roles = DB::table('model_has_roles')
            ->join('roles', 'model_has_roles.role_id', '=', 'roles.id')
            ->where('model_has_roles.model_type', User::class)
            ->where('model_has_roles.model_id', $user->id)
            ->pluck('roles.name')
            ->toArray();

        $allowedRoles = ['super_admin', 'admin', 'manager'];
        $hasAccess = count(array_intersect($roles, $allowedRoles)) > 0;

        if (!$hasAccess) {
            return response()->json([
                'success' => false,
                'message' => 'Akses ditolak. Peran Anda tidak diizinkan masuk ke panel merchant.'
            ], 403);
        }

        $tenant = Tenant::find($user->tenant_id);
        
        // If they are admin/manager, verify they have an active tenant
        if (!in_array('super_admin', $roles) && (!$tenant || $tenant->status !== 'active')) {
            return response()->json([
                'success' => false,
                'message' => 'Outlet/Toko Anda tidak aktif atau tidak ditemukan.'
            ], 403);
        }

        // Generate Sanctum token
        $token = $user->createToken('inmarketplace_auth_token')->plainTextToken;

        return response()->json([
            'success' => true,
            'message' => 'Berhasil masuk.',
            'token' => $token,
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'roles' => $roles,
            ],
            'tenant' => $tenant ? [
                'id' => $tenant->id,
                'name' => $tenant->name,
                'slug' => $tenant->slug,
            ] : null
        ]);
    }

    /**
     * POST /api/auth/logout
     */
    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json([
            'success' => true,
            'message' => 'Berhasil keluar.'
        ]);
    }

    /**
     * POST /api/auth/update-profile
     */
    public function updateProfile(Request $request)
    {
        $user = $request->user();
        
        $request->validate([
            'name'          => 'required|string|max:150',
            'password'      => 'nullable|string|min:6|confirmed',
            'store_name'    => 'required|string|max:150',
            'store_address' => 'nullable|string',
            'store_phone'   => 'nullable|string|max:20',
            'logo'          => 'nullable|image|max:2048', // max 2MB
        ]);

        try {
            return DB::transaction(function () use ($request, $user) {
                // 1. Update User Profile
                $user->name = $request->name;
                
                if ($request->filled('password')) {
                    $user->password = Hash::make($request->password);
                }
                
                $user->save();

                // 2. Update Tenant Info
                $tenant = Tenant::find($user->tenant_id);
                if ($tenant) {
                    $tenant->name = $request->store_name;
                    $tenant->address = $request->store_address;
                    $tenant->phone = $request->store_phone;

                    // Handle logo upload
                    if ($request->hasFile('logo')) {
                        // Store the logo file
                        $path = $request->file('logo')->store('logos', 'public');
                        $tenant->logo = $path;
                    }

                    $tenant->save();
                }

                return response()->json([
                    'success' => true,
                    'message' => 'Profil dan Pengaturan Toko berhasil diperbarui.',
                    'user' => [
                        'id' => $user->id,
                        'name' => $user->name,
                        'email' => $user->email,
                    ],
                    'tenant' => $tenant ? [
                        'id' => $tenant->id,
                        'name' => $tenant->name,
                        'slug' => $tenant->slug,
                        'logo' => $tenant->logo,
                        'logo_url' => $tenant->logo ? asset('storage/' . $tenant->logo) : null,
                        'address' => $tenant->address,
                        'phone' => $tenant->phone,
                    ] : null
                ]);
            });
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Gagal memperbarui profil: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * GET /api/auth/me
     */
    public function me(Request $request)
    {
        $user = $request->user();
        $tenant = Tenant::find($user->tenant_id);
        
        return response()->json([
            'success' => true,
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
            ],
            'tenant' => $tenant ? [
                'id' => $tenant->id,
                'name' => $tenant->name,
                'slug' => $tenant->slug,
                'logo' => $tenant->logo,
                'logo_url' => $tenant->logo ? asset('storage/' . $tenant->logo) : null,
                'address' => $tenant->address,
                'phone' => $tenant->phone,
            ] : null
        ]);
    }
}
