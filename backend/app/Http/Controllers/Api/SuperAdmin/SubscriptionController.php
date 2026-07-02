<?php

namespace App\Http\Controllers\Api\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\{SubscriptionPlan, TenantSubscription, Tenant, Coupon};
use App\Services\DuitkuService;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Support\Facades\Mail;
use App\Mail\PaymentSuccessMail;

class SubscriptionController extends Controller
{
    protected DuitkuService $duitku;

    public function __construct(DuitkuService $duitku)
    {
        $this->duitku = $duitku;
    }

    // ═══════════════════════════════════════════
    // SUBSCRIPTION PLANS
    // ═══════════════════════════════════════════

    public function plans()
    {
        return response()->json(SubscriptionPlan::orderBy('sort_order')->get());
    }

    public function storePlan(Request $request)
    {
        $data = $request->validate([
            'name'              => 'required|string|max:100',
            'description'       => 'nullable|string',
            'price_monthly'     => 'required|numeric|min:0',
            'price_yearly'      => 'required|numeric|min:0',
            'max_branches'      => 'required|integer|min:1',
            'max_users'         => 'required|integer|min:1',
            'max_products'      => 'required|integer|min:1',
            'has_ppob'          => 'boolean',
            'has_member'        => 'boolean',
            'has_employee'      => 'boolean',
            'has_attendance'    => 'boolean',
            'has_multi_branch'  => 'boolean',
            'has_custom_layout' => 'boolean',
            'has_wa_notification' => 'boolean',
            'has_fnb_features'  => 'boolean',
            'has_ai_analyst'    => 'boolean',
            'features'          => 'nullable|array',
            'is_active'         => 'boolean',
            'sort_order'        => 'integer',
            'has_trial'         => 'boolean',
            'trial_days'        => 'integer|min:1|max:365',
        ]);
        $data['slug'] = Str::slug($data['name']);
        $plan = SubscriptionPlan::create($data);
        return response()->json(['message' => 'Plan dibuat.', 'plan' => $plan], 201);
    }

    public function updatePlan(Request $request, SubscriptionPlan $plan)
    {
        $plan->update($request->validate([
            'name'             => 'sometimes|string|max:100',
            'description'      => 'nullable|string',
            'price_monthly'    => 'sometimes|numeric|min:0',
            'price_yearly'     => 'sometimes|numeric|min:0',
            'max_branches'     => 'sometimes|integer|min:1',
            'max_users'        => 'sometimes|integer|min:1',
            'max_products'     => 'sometimes|integer|min:1',
            'has_ppob'         => 'boolean',
            'has_member'       => 'boolean',
            'has_employee'     => 'boolean',
            'has_attendance'   => 'boolean',
            'has_multi_branch' => 'boolean',
            'has_custom_layout' => 'boolean',
            'has_wa_notification' => 'boolean',
            'has_fnb_features'  => 'boolean',
            'has_ai_analyst'    => 'boolean',
            'features'         => 'nullable|array',
            'is_active'        => 'boolean',
            'sort_order'       => 'integer',
            'has_trial'        => 'boolean',
            'trial_days'       => 'integer|min:1|max:365',
        ]));
        return response()->json(['message' => 'Plan diperbarui.', 'plan' => $plan]);
    }

    public function destroyPlan(SubscriptionPlan $plan)
    {
        if ($plan->subscriptions()->where('status', 'active')->exists()) {
            return response()->json(['message' => 'Plan masih digunakan oleh tenant aktif.'], 422);
        }
        $plan->delete();
        return response()->json(['message' => 'Plan dihapus.']);
    }

    // ═══════════════════════════════════════════
    // TENANT SUBSCRIPTIONS
    // ═══════════════════════════════════════════

    public function tenantSubscriptions(Tenant $tenant)
    {
        return response()->json(
            $tenant->subscriptions()->with('plan')->latest()->get()
        );
    }

    public function index(Request $request)
    {
        $subscriptions = TenantSubscription::with(['tenant', 'plan'])
            ->when($request->search, function($q) use ($request) {
                $q->whereHas('tenant', function($sub) use ($request) {
                    $sub->where('name', 'like', "%{$request->search}%")
                        ->orWhere('email', 'like', "%{$request->search}%");
                })->orWhere('payment_ref', 'like', "%{$request->search}%");
            })
            ->when($request->status, fn($q) => $q->where('status', $request->status))
            ->latest()
            ->paginate($request->per_page ?? 15);

        return response()->json($subscriptions);
    }

    public function approve($id)
    {
        $subscription = TenantSubscription::with('tenant')->findOrFail($id);

        if ($subscription->status === 'active') {
            return response()->json(['message' => 'Langganan sudah berstatus aktif.'], 422);
        }

        $isUpgrade = str_starts_with($subscription->payment_ref ?? '', 'UPG-');

        if ($isUpgrade) {
            TenantSubscription::where('tenant_id', $subscription->tenant_id)
                ->where('id', '!=', $subscription->id)
                ->whereIn('status', ['active', 'pending'])
                ->update(['status' => 'cancelled']);
        }

        $subscription->update([
            'status'          => 'active',
            'payment_status'  => 'paid',
            'payment_channel' => 'manual',
            'paid_at'         => now(),
        ]);

        $subscription->tenant->update(['status' => 'active']);

        if ($subscription->coupon_code) {
            $coupon = Coupon::where('code', $subscription->coupon_code)->first();
            if ($coupon) {
                $coupon->increment('used_count');
            }
        }

        // Hitung komisi sales jika ada referral
        try {
            \App\Models\SalesCommission::calculateAndRecord($subscription);
        } catch (\Exception $e) {
            \Log::warning("Sales commission record failed: " . $e->getMessage());
        }

        // Kirim WhatsApp notifikasi sukses via InWhatsApp
        $this->sendPaymentSuccessWhatsApp($subscription);

        // Kirim email notifikasi sukses
        try {
            Mail::to($subscription->tenant->email)->send(new PaymentSuccessMail($subscription));
        } catch (\Exception $e) {
            \Log::error("Manual approve success email sending failed: " . $e->getMessage());
        }

        return response()->json([
            'message' => 'Pembayaran manual berhasil disetujui (ACC). Langganan kini aktif!',
            'subscription' => $subscription->load('plan')
        ]);
    }

    public function createPaymentLink(Request $request, Tenant $tenant)
    {
        $data = $request->validate([
            'plan_id'       => 'required|exists:subscription_plans,id',
            'billing_cycle' => 'required|in:monthly,yearly',
            'coupon_code'   => 'nullable|string',
            'payment_method'=> 'nullable|string',
        ]);

        $plan   = SubscriptionPlan::findOrFail($data['plan_id']);
        $amount = $data['billing_cycle'] === 'monthly' ? $plan->price_monthly : $plan->price_yearly;
        $discount = 0;

        if ($data['coupon_code']) {
            $coupon = Coupon::where('code', $data['coupon_code'])->first();
            if ($coupon && $coupon->isValid($amount)) {
                $discount = $coupon->calculateDiscount($amount);
            }
        }

        $finalAmount = max(0, $amount - $discount);
        $merchantRef = 'SUB-' . $tenant->id . '-' . time();

        // Buat subscription dengan status pending
        $subscription = TenantSubscription::create([
            'tenant_id'      => $tenant->id,
            'plan_id'        => $plan->id,
            'billing_cycle'  => $data['billing_cycle'],
            'amount'         => $amount,
            'discount_amount'=> $discount,
            'final_amount'   => $finalAmount,
            'coupon_code'    => $data['coupon_code'],
            'start_date'     => now(),
            'end_date'       => $data['billing_cycle'] === 'monthly' ? now()->addMonth() : now()->addYear(),
            'status'         => 'pending',
            'payment_status' => 'unpaid',
        ]);

        // Fetch Duitku credentials configured by Super Admin in System Settings
        $settings = [
            'duitku_merchant_code' => \App\Models\SystemSetting::getVal('duitku_merchant_code'),
            'duitku_api_key'       => \App\Models\SystemSetting::getVal('duitku_api_key'),
            'duitku_sandbox'       => \App\Models\SystemSetting::getVal('duitku_sandbox'),
        ];

        // Buat payment link di Duitku
        try {
            $duitkuRes = $this->duitku->createInvoice([
                'merchantOrderId' => $merchantRef,
                'paymentAmount'   => (int) $finalAmount,
                'productDetails'  => "Langganan {$plan->name} ({$data['billing_cycle']})",
                'email'           => $tenant->email,
                'phoneNumber'     => $tenant->phone ?? '',
                'paymentMethod'   => $data['payment_method'] ?? '', // Pass payment method selected
                'callbackUrl'     => url('/api/payment/duitku/callback'),
                'returnUrl'       => config('app.frontend_url') . '/subscription/success',
            ], $settings);

            $subscription->update([
                'payment_ref'  => $merchantRef,
                'payment_data' => $duitkuRes,
            ]);

            return response()->json([
                'subscription' => $subscription,
                'payment'      => $duitkuRes,
            ]);
        } catch (\Exception $e) {
            $subscription->delete();
            return response()->json([
                'message' => 'Gagal membuat link pembayaran Duitku: ' . $e->getMessage(),
            ], 500);
        }
    }

    // ═══════════════════════════════════════════
    // COUPONS
    // ═══════════════════════════════════════════

    public function coupons(Request $request)
    {
        return response()->json(
            \App\Models\Coupon::when($request->search, fn($q) => $q->where('code', 'like', "%{$request->search}%"))
                ->latest()->paginate(20)
        );
    }

    public function storeCoupon(Request $request)
    {
        $data = $request->validate([
            'code'        => 'required|string|unique:coupons',
            'name'        => 'required|string|max:100',
            'type'        => 'required|in:percent,fixed',
            'value'       => 'required|numeric|min:0',
            'max_discount'=> 'nullable|numeric|min:0',
            'min_purchase'=> 'nullable|numeric|min:0',
            'max_usage'   => 'nullable|integer|min:1',
            'valid_from'  => 'required|date',
            'valid_until' => 'required|date|after:valid_from',
        ]);
        $coupon = \App\Models\Coupon::create($data);
        return response()->json(['message' => 'Kupon dibuat.', 'coupon' => $coupon], 201);
    }

    public function updateCoupon(Request $request, \App\Models\Coupon $coupon)
    {
        $coupon->update($request->validate([
            'name'        => 'sometimes|string|max:100',
            'value'       => 'sometimes|numeric|min:0',
            'max_discount'=> 'nullable|numeric|min:0',
            'min_purchase'=> 'nullable|numeric|min:0',
            'max_usage'   => 'nullable|integer|min:1',
            'valid_from'  => 'sometimes|date',
            'valid_until' => 'sometimes|date',
            'is_active'   => 'boolean',
        ]));
        return response()->json(['message' => 'Kupon diperbarui.', 'coupon' => $coupon]);
    }

    public function destroyCoupon(\App\Models\Coupon $coupon)
    {
        $coupon->delete();
        return response()->json(['message' => 'Kupon dihapus.']);
    }

    /**
     * Duitku callback handler
     * Handles SUB-/UPG-/REG- (subscriptions), PPOB-TP- (PPOB Topups) using platform key,
     * and cashier transactions using Tenant specific keys.
     */
    public function duitkuCallback(Request $request)
    {
        $data = $request->all();
        \Log::info("Duitku Callback Payload: " . json_encode($data));

        $merchantRef = $data['merchantOrderId'] ?? null;
        $resultCode  = $data['resultCode'] ?? null;

        if (!$merchantRef) {
            return response()->json(['message' => 'Invalid callback data structure'], 400);
        }

        // Determine if it is a platform payment (Subscription/Upgrade/Registration or PPOB Topup)
        $isPlatformPayment = str_starts_with($merchantRef, 'SUB-') 
            || str_starts_with($merchantRef, 'UPG-') 
            || str_starts_with($merchantRef, 'REG-') 
            || str_starts_with($merchantRef, 'PPOB-TP-')
            || str_starts_with($merchantRef, 'MOD-');

        if ($isPlatformPayment) {
            // Platform payment uses Super Admin's Duitku Key
            $merchantKey = \App\Models\SystemSetting::getVal('duitku_api_key');
            if (!$merchantKey) {
                return response()->json(['message' => 'Duitku API Key not configured on system.'], 400);
            }

            if (!$this->duitku->validateCallbackSignature($data, $merchantKey)) {
                \Log::error("Duitku Callback Signature Verification Failed (Platform)", ['payload' => $data]);
                return response()->json(['message' => 'Invalid signature'], 400);
            }

            // Case 1: PPOB Topup
            if (str_starts_with($merchantRef, 'PPOB-TP-')) {
                $topup = \App\Models\PpobTopup::where('reference', $merchantRef)->first();
                if ($topup && $topup->status === 'pending') {
                    if ($resultCode === '00') {
                        \Illuminate\Support\Facades\DB::transaction(function () use ($topup) {
                            $tenant = $topup->tenant;
                            $balanceBefore = $tenant->ppob_balance;
                            $tenant->increment('ppob_balance', $topup->amount);
                            $balanceAfter = $tenant->fresh()->ppob_balance;

                            \App\Models\TenantPpobMutation::create([
                                'tenant_id'      => $tenant->id,
                                'type'           => 'topup',
                                'amount'         => $topup->amount,
                                'balance_before' => $balanceBefore,
                                'balance_after'  => $balanceAfter,
                                'description'    => "Top Up Saldo PPOB (Duitku - Ref: {$topup->reference})",
                                'reference_id'   => $topup->id,
                                'reference_type' => \App\Models\PpobTopup::class,
                            ]);

                            $topup->update(['status' => 'success']);
                        });
                    } else {
                        $topup->update(['status' => 'failed']);
                    }
                }
                return response('SUCCESS', 200)->header('Content-Type', 'text/plain');
            }

            // Case 4: Module Activation
            if (str_starts_with($merchantRef, 'MOD-')) {
                $tenantModule = \App\Models\TenantModule::where('payment_ref', $merchantRef)->first();
                if ($tenantModule) {
                    if ($resultCode === '00') {
                        $durationDays = $tenantModule->billing_cycle === 'yearly' ? 365 : 30;
                        $tenantModule->update([
                            'status' => 'active',
                            'payment_status' => 'paid',
                            'payment_channel' => $data['paymentCode'] ?? null,
                            'expires_at' => now()->addDays($durationDays),
                            'paid_at' => now(),
                        ]);
                        $this->sendModuleSuccessWhatsApp($tenantModule);
                    } else {
                        $tenantModule->update([
                            'status' => 'inactive',
                            'payment_status' => 'failed',
                        ]);
                    }
                }
                return response('SUCCESS', 200)->header('Content-Type', 'text/plain');
            }

            // Case 2: Tenant Subscription / Upgrade / Registration
            $subscription = TenantSubscription::where('payment_ref', $merchantRef)->first();
            if (!$subscription) {
                return response()->json(['message' => 'Not found'], 404);
            }

            $isUpgrade = str_starts_with($merchantRef, 'UPG-');

            if ($resultCode === '00') {
                if ($isUpgrade) {
                    TenantSubscription::where('tenant_id', $subscription->tenant_id)
                        ->where('id', '!=', $subscription->id)
                        ->whereIn('status', ['active', 'pending'])
                        ->update(['status' => 'cancelled']);
                }

                $subscription->update([
                    'status'          => 'active',
                    'payment_status'  => 'paid',
                    'payment_channel' => $data['paymentCode'] ?? null,
                    'paid_at'         => now(),
                ]);
                $subscription->tenant->update(['status' => 'active']);

                if ($subscription->coupon_code) {
                    $coupon = \App\Models\Coupon::where('code', $subscription->coupon_code)->first();
                    if ($coupon) {
                        $coupon->increment('used_count');
                    }
                }

                \App\Models\SalesCommission::calculateAndRecord($subscription);
                $this->sendPaymentSuccessWhatsApp($subscription);

                try {
                    Mail::to($subscription->tenant->email)->send(new PaymentSuccessMail($subscription));
                } catch (\Exception $e) {
                    \Log::error("Duitku success email sending failed: " . $e->getMessage());
                }
            } else {
                $subscription->update(['status' => 'cancelled', 'payment_status' => 'unpaid']);
            }

            return response('SUCCESS', 200)->header('Content-Type', 'text/plain');
        }

        // Case 3: POS Cashier checkout (using Tenant's Duitku Key)
        $transaction = \App\Models\Transaction::where('transaction_code', $merchantRef)
            ->orWhere('payment_data->temp_ref', $merchantRef)
            ->first();

        if (!$transaction) {
            \Log::warning("Duitku Callback: Transaction not found for Order ID [{$merchantRef}]");
            return response()->json(['message' => 'Transaction not found'], 404);
        }

        if ($transaction->status === 'completed') {
            return response('SUCCESS', 200)->header('Content-Type', 'text/plain');
        }

        $tenant = $transaction->tenant;
        if (!$tenant) {
            return response()->json(['message' => 'Tenant not found'], 404);
        }

        $settings = $tenant->settings ?? [];
        $creds = $this->duitku->getCredentials($settings);

        if (empty($creds['api_key'])) {
            return response()->json(['message' => 'Tenant Duitku Key not configured.'], 400);
        }

        if (!$this->duitku->validateCallbackSignature($data, $creds['api_key'])) {
            \Log::error("Duitku Callback Signature Verification Failed (POS Cashier)", ['payload' => $data]);
            return response()->json(['message' => 'Invalid signature'], 400);
        }

        if ($resultCode === '00') {
            $transaction->update(['status' => 'completed']);
            $posService = app(\App\Services\PosService::class);
            $posService->postCompletedPayment($transaction);
        } else {
            $transaction->update(['status' => 'failed']);
        }

        return response('SUCCESS', 200)->header('Content-Type', 'text/plain');
    }

    /**
     * Send payment success notification via WhatsApp using InWhatsApp.
     */
    private function sendPaymentSuccessWhatsApp($subscription): void
    {
        try {
            $tenant = $subscription->tenant;
            if (!$tenant) return;

            $inwhatsappUrl = \App\Models\SystemSetting::getVal('inwhatsapp_url') ?? env('INWHATSAPP_URL', 'http://localhost:5001');
            $inwhatsappApiKey = \App\Models\SystemSetting::getVal('inwhatsapp_api_key') ?? env('INWHATSAPP_API_KEY', 'inwhatsapp_secret');

            if (empty($inwhatsappUrl)) {
                \Log::info("InWhatsApp Gateway URL empty. Skipping success notification for Tenant [{$tenant->name}]");
                return;
            }

            $owner = $tenant->users()->first();
            $ownerName = $owner ? $owner->name : $tenant->name;
            $planName = $subscription->plan ? $subscription->plan->name : 'Premium';
            $appName = \App\Models\SystemSetting::getVal('app_name') ?? env('APP_NAME', 'InKasir');
            $appUrl = config('app.url') ?? url('/');

            // Normalisasi nomor telepon
            $phone = $tenant->phone;
            $phone = preg_replace('/[^0-9]/', '', $phone);
            if (str_starts_with($phone, '0')) {
                $phone = '62' . substr($phone, 1);
            } elseif (str_starts_with($phone, '8')) {
                $phone = '62' . $phone;
            }

            $template = \App\Models\SystemSetting::getVal('wa_template_payment_success');
            $message = \App\Models\SystemSetting::parseTemplate($template, [
                'app_name' => $appName,
                'owner_name' => $ownerName,
                'store_name' => $tenant->name,
                'plan_name' => $planName,
                'billing_cycle' => $subscription->billing_cycle === 'yearly' ? 'Tahunan' : 'Bulanan',
                'app_url' => $appUrl,
            ]);

            $response = \Illuminate\Support\Facades\Http::withHeaders([
                'Authorization' => $inwhatsappApiKey,
            ])->post(rtrim($inwhatsappUrl, '/') . '/api/send', [
                'number'  => $phone,
                'message' => $message,
            ]);

            if ($response->successful()) {
                \Log::info("Payment success WA notification sent via InWhatsApp to {$phone}");
            } else {
                \Log::warning('InWhatsApp payment success WA failed: ' . $response->body());
            }
        } catch (\Exception $e) {
            \Log::error('InWhatsApp payment success notification exception: ' . $e->getMessage());
        }
    }

    /**
     * Send module activation success notification via WhatsApp using InWhatsApp.
     */
    private function sendModuleSuccessWhatsApp($tenantModule): void
    {
        try {
            $tenant = $tenantModule->tenant;
            if (!$tenant) return;

            $inwhatsappUrl = \App\Models\SystemSetting::getVal('inwhatsapp_url') ?? env('INWHATSAPP_URL', 'http://localhost:5001');
            $inwhatsappApiKey = \App\Models\SystemSetting::getVal('inwhatsapp_api_key') ?? env('INWHATSAPP_API_KEY', 'inwhatsapp_secret');

            if (empty($inwhatsappUrl)) {
                \Log::info("InWhatsApp Gateway URL empty. Skipping module activation notification for Tenant [{$tenant->name}]");
                return;
            }

            // Normalisasi nomor telepon
            $phone = $tenant->phone;
            $phone = preg_replace('/[^0-9]/', '', $phone);
            if (str_starts_with($phone, '0')) {
                $phone = '62' . substr($phone, 1);
            } elseif (str_starts_with($phone, '8')) {
                $phone = '62' . $phone;
            }

            $appName = \App\Models\SystemSetting::getVal('app_name') ?? env('APP_NAME', 'InKasir');
            $moduleName = $tenantModule->module_key === 'inwhatsapp' ? 'InWhatsApp Gateway' : $tenantModule->module_key;
            $billingCycle = $tenantModule->billing_cycle === 'yearly' ? 'Tahunan' : 'Bulanan';

            $message = "✅ *Aktivasi Modul Berhasil!*\n\nHalo Kak,\nTerima kasih! Pembayaran untuk modul berikut telah dikonfirmasi dan disetujui:\n• Toko/Outlet: *{$tenant->name}*\n• Modul Aktif: *{$moduleName}*\n• Siklus Layanan: *{$billingCycle}*\n• Status Modul: *AKTIF* 🟢\n\nSilakan masuk ke panel admin Anda untuk mulai menggunakan fitur tambahan ini.\n\nSalam hangat,\nTim {$appName}";

            $response = \Illuminate\Support\Facades\Http::withHeaders([
                'Authorization' => $inwhatsappApiKey,
            ])->post(rtrim($inwhatsappUrl, '/') . '/api/send', [
                'number'  => $phone,
                'message' => $message,
            ]);

            if ($response->successful()) {
                \Log::info("Module activation success WA notification sent via InWhatsApp to {$phone}");
            } else {
                \Log::warning('InWhatsApp module success WA failed: ' . $response->body());
            }
        } catch (\Exception $e) {
            \Log::error('InWhatsApp module success notification exception: ' . $e->getMessage());
        }
    }

    /**
     * GET /api/super-admin/modules
     * List all tenant modules activation requests and status.
     */
    public function moduleIndex(Request $request)
    {
        $modules = \App\Models\TenantModule::with('tenant')
            ->when($request->search, function($q) use ($request) {
                $q->whereHas('tenant', function($sub) use ($request) {
                    $sub->where('name', 'like', "%{$request->search}%")
                        ->orWhere('email', 'like', "%{$request->search}%");
                })->orWhere('payment_ref', 'like', "%{$request->search}%");
            })
            ->when($request->status, fn($q) => $q->where('status', $request->status))
            ->latest()
            ->paginate($request->per_page ?? 15);

        return response()->json($modules);
    }

    /**
     * POST /api/super-admin/modules/{id}/approve
     * Approve a module activation request.
     */
    public function approveModule($id)
    {
        $tenantModule = \App\Models\TenantModule::with('tenant')->findOrFail($id);

        if ($tenantModule->status === 'active') {
            return response()->json(['message' => 'Modul sudah berstatus aktif.'], 422);
        }

        $durationDays = $tenantModule->billing_cycle === 'yearly' ? 365 : 30;

        $tenantModule->update([
            'status'          => 'active',
            'payment_status'  => 'paid',
            'payment_channel' => 'manual',
            'expires_at'      => now()->addDays($durationDays),
            'paid_at'         => now(),
        ]);

        $this->sendModuleSuccessWhatsApp($tenantModule);

        return response()->json([
            'message' => 'Pembayaran modul berhasil disetujui (ACC). Modul kini aktif!',
            'module' => $tenantModule
        ]);
    }

    public function pendingCount()
    {
        $pendingSubscriptions = TenantSubscription::where('status', 'pending')->count();
        $pendingModules = \App\Models\TenantModule::where('status', 'pending')->count();

        return response()->json([
            'pending_subscriptions' => $pendingSubscriptions,
            'pending_modules' => $pendingModules,
            'total' => $pendingSubscriptions + $pendingModules
        ]);
    }
}
