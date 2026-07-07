<?php

namespace App\Http\Controllers\Api\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    /**
     * Login dengan email & password (Admin/Manager)
     */
    public function login(Request $request)
    {
        $request->validate([
            'email'    => 'required|email',
            'password' => 'required',
            'device'   => 'nullable|string',
        ]);

        $user = User::with(['tenant', 'branch'])
            ->where('email', $request->email)
            ->where('status', 'active')
            ->first();

        if (!$user || !Hash::check($request->password, $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['Email atau password salah.'],
            ]);
        }

        // Cek subscription tenant
        if ($user->tenant_id && !$user->hasRole('super_admin')) {
            $tenant = $user->tenant;
            if (!$tenant || !in_array($tenant->status, ['active', 'trial'])) {
                // Find latest pending/unpaid subscription
                $sub = \App\Models\TenantSubscription::where('tenant_id', $tenant->id)
                    ->where('status', 'pending')
                    ->latest()
                    ->first();
                
                // If no pending subscription exists, auto-create one so they can proceed to pay
                if (!$sub) {
                    $lastSub = \App\Models\TenantSubscription::where('tenant_id', $tenant->id)
                        ->latest()
                        ->first();
                    
                    if ($lastSub) {
                        $planId = $lastSub->plan_id;
                        $billingCycle = $lastSub->billing_cycle;
                        $plan = $lastSub->plan;
                    } else {
                        // Default to Premium plan monthly
                        $plan = \App\Models\SubscriptionPlan::where('slug', 'premium')->first()
                            ?: \App\Models\SubscriptionPlan::first();
                        $planId = $plan ? $plan->id : 1;
                        $billingCycle = 'monthly';
                    }

                    $planPrice = 150000;
                    if ($plan) {
                        $planPrice = $billingCycle === 'yearly' ? (float)$plan->price_yearly : (float)$plan->price_monthly;
                    }

                    $merchantRef = 'SUB-' . $tenant->id . '-' . time();
                    $sub = \App\Models\TenantSubscription::create([
                        'tenant_id'       => $tenant->id,
                        'plan_id'         => $planId,
                        'billing_cycle'   => $billingCycle,
                        'amount'          => $planPrice,
                        'discount_amount' => 0,
                        'final_amount'    => $planPrice,
                        'start_date'      => now(),
                        'end_date'        => $billingCycle === 'yearly' ? now()->addYear() : now()->addMonth(),
                        'status'          => 'pending',
                        'payment_status'  => 'unpaid',
                        'payment_ref'     => $merchantRef,
                    ]);
                }
                
                $checkoutUrl = null;
                $planName = 'Premium';
                $finalPrice = 0;
                $billingCycle = 'monthly';

                if ($sub) {
                    $planName = $sub->plan ? $sub->plan->name : 'Premium';
                    $finalPrice = (float)$sub->final_amount;
                    $billingCycle = $sub->billing_cycle;

                    // Generate a new unique merchant order ID for this login attempt to avoid Duitku duplication/expiry issues
                    $prefix = str_starts_with($sub->payment_ref ?? '', 'REG-') ? 'REG-' : 'SUB-';
                    $newPaymentRef = $prefix . $tenant->id . '-' . time();
                    $checkoutUrl = null;

                    if ($finalPrice > 0) {
                        $gateway = \App\Models\SystemSetting::resolveActiveGateway();
                        try {
                            if ($gateway === 'midtrans') {
                                $midtrans = app(\App\Services\MidtransService::class);
                                $midtransRes = $midtrans->createInvoice([
                                    'merchantOrderId' => $newPaymentRef,
                                    'paymentAmount'   => (int)$sub->final_amount,
                                    'productDetails'  => "Langganan {$planName} ({$sub->billing_cycle})",
                                    'email'           => $tenant->email,
                                    'phoneNumber'     => $tenant->phone ?? '',
                                    'customerName'    => $tenant->name,
                                ]);
                                $sub->update([
                                    'payment_ref'  => $newPaymentRef,
                                    'payment_data' => $midtransRes,
                                ]);
                                $checkoutUrl = $midtransRes['url'] ?? null;
                            } elseif ($gateway === 'tripay') {
                                $tripay = app(\App\Services\TripayService::class);
                                $requestedMethod = $request->input('payment_gateway') ?? $request->input('payment_method');
                                $tripayMethod = 'QRIS';
                                if ($requestedMethod && str_starts_with($requestedMethod, 'tripay_')) {
                                    $tripayMethod = substr($requestedMethod, 7);
                                }
                                $tripayRes = $tripay->createInvoice([
                                    'merchantOrderId' => $newPaymentRef,
                                    'paymentAmount'   => (int)$sub->final_amount,
                                    'productDetails'  => "Langganan {$planName} ({$sub->billing_cycle})",
                                    'email'           => $tenant->email,
                                    'phoneNumber'     => $tenant->phone ?? '',
                                    'customerName'    => $tenant->name,
                                    'paymentMethod'   => $tripayMethod,
                                    'callbackUrl'     => url('/api/payment/tripay/callback'),
                                    'returnUrl'       => url("/payment/subscription/return?device=" . ($request->device ?? 'web')),
                                ]);
                                $sub->update([
                                    'payment_ref'  => $newPaymentRef,
                                    'payment_data' => $tripayRes,
                                ]);
                                $checkoutUrl = $tripayRes['url'] ?? null;
                            } elseif ($gateway === 'duitku') {
                                $duitku = app(\App\Services\DuitkuService::class);
                                $settings = [
                                    'duitku_merchant_code' => \App\Models\SystemSetting::getVal('duitku_merchant_code'),
                                    'duitku_api_key'       => \App\Models\SystemSetting::getVal('duitku_api_key'),
                                    'duitku_sandbox'       => \App\Models\SystemSetting::getVal('duitku_sandbox'),
                                ];
                                $duitkuRes = $duitku->createInvoice([
                                    'merchantOrderId' => $newPaymentRef,
                                    'paymentAmount'   => (int)$sub->final_amount,
                                    'productDetails'  => "Langganan {$planName} ({$sub->billing_cycle})",
                                    'email'           => $tenant->email,
                                    'phoneNumber'     => $tenant->phone ?? '',
                                    'paymentMethod'   => '',
                                    'callbackUrl'     => url('/api/payment/duitku/callback'),
                                    'returnUrl'       => url("/payment/subscription/return?device=" . ($request->device ?? 'web')),
                                ], $settings);

                                $sub->update([
                                    'payment_ref'  => $newPaymentRef,
                                    'payment_data' => $duitkuRes,
                                ]);
                                $checkoutUrl = $duitkuRes['url'] ?? null;
                            } else {
                                // Manual Payment
                                $sub->update([
                                    'payment_ref'  => $newPaymentRef,
                                    'payment_data' => ['manual' => true],
                                ]);
                                $checkoutUrl = config('app.frontend_url') . "/payment/manual?ref={$newPaymentRef}";
                            }
                        } catch (\Exception $err) {
                            \Log::error('Regenerate gateway invoice failed: ' . $err->getMessage());
                            if (config('app.debug')) {
                                $checkoutUrl = url('/api/payment/simulate') . '?ref=' . $newPaymentRef . '&amount=' . $sub->final_amount . '&name=' . urlencode($tenant->name);
                            }
                        }
                    }
                }

                return response()->json([
                    'message'       => 'Langganan toko Anda tidak aktif. Silakan lakukan pembayaran.',
                    'code'          => 'SUBSCRIPTION_INACTIVE',
                    'checkout_url'  => $checkoutUrl,
                    'plan_name'     => $planName,
                    'plan_price'    => $finalPrice,
                    'billing_cycle' => $billingCycle,
                ], 403);
            }
        }

        $user->update(['last_login_at' => now()]);

        $abilities = $user->hasRole('super_admin') ? ['*'] : ['tenant'];
        $token = $user->createToken($request->device ?? 'web', $abilities)->plainTextToken;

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
                    'id'           => $user->tenant->id,
                    'name'         => $user->tenant->name,
                    'logo'         => $user->tenant->logo,
                    'status'       => $user->tenant->status,
                    'ppob_balance' => (float)$user->tenant->ppob_balance,
                ] : null,
                'branch' => $user->branch ? [
                    'id'   => $user->branch->id,
                    'name' => $user->branch->name,
                ] : null,
            ],
        ]);
    }

    /**
     * Login kasir via PIN (untuk POS terminal)
     */
    public function pinLogin(Request $request)
    {
        $request->validate([
            'branch_id' => 'required|integer',
            'pin'       => 'required|digits:6',
        ]);

        $user = User::where('pin', $request->pin)
            ->where('status', 'active')
            ->first();

        if (!$user) {
            return response()->json(['message' => 'PIN tidak valid.'], 401);
        }

        // Owner/Admin (hasRole('admin')) tidak dibatasi branch_id-nya,
        // Sedangkan kasir biasa harus dicocokkan branch_id miliknya dengan request.
        if (!$user->hasRole('admin') && $user->branch_id !== (int)$request->branch_id) {
            return response()->json(['message' => 'Kasir tidak terdaftar di outlet ini.'], 403);
        }

        $user->update(['last_login_at' => now()]);

        $token = $user->createToken('pos-terminal', ['pos'])->plainTextToken;

        return response()->json([
            'token' => $token,
            'user'  => [
                'id'     => $user->id,
                'name'   => $user->name,
                'roles'  => $user->getRoleNames(),
                'branch' => [
                    'id'   => $user->branch_id ?? (int)$request->branch_id, 
                    'name' => $user->branch?->name ?? \App\Models\Branch::find($request->branch_id)?->name
                ],
            ],
        ]);
    }

    /**
     * Logout
     */
    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();
        return response()->json(['message' => 'Logout berhasil.']);
    }

    /**
     * Profile user yang sedang login
     */
    public function me(Request $request)
    {
        $user = $request->user()->load(['tenant.modules', 'branch', 'roles']);
        $userData = $user->toArray();
        $userData['permissions'] = $user->custom_permissions ?? $user->getAllPermissions()->pluck('name');
        return response()->json($userData);
    }

    /**
     * Update profile
     */
    public function updateProfile(Request $request)
    {
        $user = $request->user();
        $request->validate([
            'name'     => 'sometimes|string|max:100',
            'phone'    => 'sometimes|nullable|string|max:20',
            'password' => 'sometimes|nullable|min:8|confirmed',
            'pin'      => 'sometimes|nullable|digits:6',
            'photo'    => 'sometimes|nullable|image|mimes:jpeg,png,jpg,gif,webp|max:2048',
        ]);

        $data = $request->only(['name', 'phone', 'pin']);
        if ($request->filled('password')) {
            $data['password'] = Hash::make($request->password);
        }

        if ($request->hasFile('photo')) {
            // Delete old photo if exists
            if ($user->photo) {
                \Illuminate\Support\Facades\Storage::disk('public')->delete($user->photo);
            }
            $path = $request->file('photo')->store('users', 'public');
            $data['photo'] = $path;
        }

        $user->update($data);
        return response()->json([
            'message' => 'Profile berhasil diperbarui.',
            'user'  => [
                'id'         => $user->id,
                'name'       => $user->name,
                'email'      => $user->email,
                'username'   => $user->username,
                'photo'      => $user->photo,
                'phone'      => $user->phone,
                'pin'        => $user->pin,
                'roles'      => $user->getRoleNames(),
                'permissions'=> $user->custom_permissions ?? $user->getAllPermissions()->pluck('name'),
                'tenant'     => $user->tenant ? [
                    'id'           => $user->tenant->id,
                    'name'         => $user->tenant->name,
                    'logo'         => $user->tenant->logo,
                    'status'       => $user->tenant->status,
                    'ppob_balance' => (float)$user->tenant->ppob_balance,
                ] : null,
                'branch' => $user->branch ? [
                    'id'   => $user->branch->id,
                    'name' => $user->branch->name,
                ] : null,
            ],
        ]);
    }

    /**
     * Update tenant/owner location
     */
    public function updateLocation(Request $request)
    {
        $request->validate([
            'latitude'  => 'required|numeric',
            'longitude' => 'required|numeric',
        ]);

        $user = $request->user();
        if ($user && $user->tenant_id) {
            $user->tenant->update([
                'latitude'  => $request->latitude,
                'longitude' => $request->longitude,
            ]);
            return response()->json(['message' => 'Lokasi tenant berhasil diperbarui.']);
        }

        return response()->json(['message' => 'Tenant tidak ditemukan.'], 404);
    }
}
