<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use App\Models\User;
use App\Models\Tenant;
use App\Models\Branch;
use App\Models\TenantModule;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Laravel\Sanctum\PersonalAccessToken;

class MarketplaceAuthenticate
{
    /**
     * Handle an incoming request.
     */
    public function handle(Request $request, Closure $next)
    {
        $token = $request->bearerToken();
        if (!$token) {
            return response()->json(['message' => 'Unauthenticated. Token missing.'], 401);
        }

        // 1. Check if token exists locally in InMarketplace database
        $tokenModel = PersonalAccessToken::findToken($token);
        if ($tokenModel) {
            $user = $tokenModel->tokenable;
            if ($user && $user->status === 'active') {
                // If this is an InKasir SSO token, ensure tenant is marked as integrated
                if ($tokenModel->name === 'inkasir_sso_token' && $user->tenant) {
                    $tenant = $user->tenant;
                    $settings = $tenant->settings;
                    if (is_string($settings)) {
                        $settings = json_decode($settings, true) ?? [];
                    }
                    if (!is_array($settings)) {
                        $settings = [];
                    }
                    if (empty($settings['is_inkasir_connected'])) {
                        $settings['is_inkasir_connected'] = true;
                        $tenant->settings = $settings;
                        $tenant->save();
                        Log::info("Auto-healed is_inkasir_connected for tenant: {$tenant->slug}");
                    }
                }
                auth()->login($user);
                return $next($request);
            }
        }

        // 2. Fallback: Validate token via InKasir API
        $inkasirUrl = config('services.inkasir.url');
        try {
            Log::info("Attempting cross-db SSO token verification with InKasir API at: " . $inkasirUrl);
            $response = Http::withHeaders([
                'Authorization' => 'Bearer ' . $token,
                'Accept' => 'application/json'
            ])->get($inkasirUrl . '/api/me');

            if ($response->successful()) {
                $data = $response->json();
                $userData = $data['user'] ?? $data;
                $tenantData = $data['tenant'] ?? null;

                if ($userData) {
                    // Find or create Tenant locally in inmarketplace_db
                    $localTenant = null;
                    if ($tenantData) {
                        $settings = $tenantData['settings'] ?? null;
                        if (is_string($settings)) {
                            $settings = json_decode($settings, true) ?? [];
                        }
                        if (!is_array($settings)) {
                            $settings = [];
                        }
                        // SSO login via InKasir = user is a module user → mark as integrated
                        $settings['is_inkasir_connected'] = true;

                        $localTenant = Tenant::updateOrCreate(
                            ['id' => $tenantData['id']],
                            [
                                'name' => $tenantData['name'] ?? 'Toko Sync',
                                'slug' => $tenantData['slug'] ?? 'toko-sync',
                                'email' => $tenantData['email'] ?? $userData['email'],
                                'phone' => $tenantData['phone'] ?? null,
                                'status' => 'active',
                                'settings' => $settings,
                            ]
                        );
                    }

                    // Find or create default main branch locally
                    $localBranch = null;
                    if ($localTenant) {
                        $localBranch = Branch::updateOrCreate(
                            ['tenant_id' => $localTenant->id, 'is_main' => true],
                            [
                                'name' => 'Cabang Utama',
                                'code' => 'MAIN-' . $localTenant->id,
                                'is_active' => true,
                            ]
                        );
                    }

                    // Find or create User locally
                    $localUser = User::updateOrCreate(
                        ['email' => $userData['email']],
                        [
                            'tenant_id' => $localTenant ? $localTenant->id : null,
                            'branch_id' => $localBranch ? $localBranch->id : null,
                            'name' => $userData['name'],
                            'password' => $userData['password'] ?? Hash::make(Str::random(16)),
                            'status' => 'active',
                        ]
                    );

                    // Sync tenant modules locally
                    if ($localTenant) {
                        // Always ensure inmarketplace is active under SSO
                        TenantModule::updateOrCreate(
                            [
                                'tenant_id' => $localTenant->id,
                                'module_key' => 'inmarketplace',
                            ],
                            [
                                'status' => 'active',
                                'billing_cycle' => 'monthly',
                                'amount' => 0,
                                'final_amount' => 0,
                                'payment_status' => 'paid',
                                'payment_ref' => 'SSO-SYNC-' . $localTenant->id,
                                'expires_at' => now()->addDays(30),
                                'paid_at' => now(),
                            ]
                        );

                        // Sync other modules (like inwhatsapp, inabsen)
                        if (isset($tenantData['modules']) && is_array($tenantData['modules'])) {
                            foreach ($tenantData['modules'] as $mod) {
                                if (($mod['module_key'] ?? '') !== 'inmarketplace') {
                                    TenantModule::updateOrCreate(
                                        [
                                            'tenant_id' => $localTenant->id,
                                            'module_key' => $mod['module_key'],
                                        ],
                                        [
                                            'status' => $mod['status'] ?? 'inactive',
                                            'billing_cycle' => $mod['billing_cycle'] ?? 'monthly',
                                            'amount' => $mod['amount'] ?? 0,
                                            'final_amount' => $mod['final_amount'] ?? 0,
                                            'payment_status' => $mod['payment_status'] ?? 'unpaid',
                                            'payment_ref' => $mod['payment_ref'] ?? null,
                                            'expires_at' => $mod['expires_at'] ?? null,
                                            'paid_at' => $mod['paid_at'] ?? null,
                                        ]
                                    );
                                }
                            }
                        }
                    }

                    // Save the token hash to InMarketplace personal_access_tokens for local bypass in future calls
                    $plainToken = $token;
                    if (strpos($token, '|') !== false) {
                        $parts = explode('|', $token, 2);
                        $plainToken = $parts[1];
                    }
                    $hashedToken = hash('sha256', $plainToken);

                    // Check if token already inserted to avoid duplicate key errors
                    $tokenExists = DB::table('personal_access_tokens')->where('token', $hashedToken)->exists();
                    if (!$tokenExists) {
                        DB::table('personal_access_tokens')->insert([
                            'tokenable_type' => User::class,
                            'tokenable_id' => $localUser->id,
                            'name' => 'inkasir_sso_token',
                            'token' => $hashedToken,
                            'abilities' => json_encode(['*']),
                            'created_at' => now(),
                            'updated_at' => now(),
                        ]);
                    }

                    auth()->login($localUser);
                    Log::info("SSO Login successful for user: {$localUser->email}");
                    return $next($request);
                }
            } else {
                Log::warning("SSO verification against InKasir API returned status: " . $response->status());
            }
        } catch (\Exception $e) {
            Log::error('Cross-db SSO token validation exception: ' . $e->getMessage());
        }

        return response()->json(['message' => 'Unauthenticated. Invalid token.'], 401);
    }
}
