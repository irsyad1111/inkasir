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
            'max_transactions_monthly' => 'sometimes|integer|min:0',
            'max_report_history_days'  => 'sometimes|integer|min:0',
            'max_wa_daily_limit'       => 'sometimes|integer|min:0',
            'has_wa_watermark'         => 'boolean',
            'has_ppob'          => 'boolean',
            'has_member'        => 'boolean',
            'has_employee'      => 'boolean',
            'has_attendance'    => 'boolean',
            'has_multi_branch'  => 'boolean',
            'has_custom_layout' => 'boolean',
            'has_wa_notification' => 'boolean',
            'has_fnb_features'  => 'boolean',
            'has_ai_analyst'    => 'boolean',
            'has_ai_product_scan' => 'boolean',
            'max_ai_scan_monthly' => 'integer|min:-1',
            'has_shared_qris'   => 'boolean',
            'has_cash_reconciliation' => 'boolean',
            'has_report_sales'    => 'boolean',
            'has_report_po'       => 'boolean',
            'has_report_loyalty'  => 'boolean',
            'has_report_finance'  => 'boolean',
            'has_manual_transaction' => 'boolean',
            'has_kasbon'          => 'boolean',
            'has_personal_finance' => 'boolean',
            'has_product_bundling' => 'boolean',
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
            'max_transactions_monthly' => 'sometimes|integer|min:0',
            'max_report_history_days'  => 'sometimes|integer|min:0',
            'max_wa_daily_limit'       => 'sometimes|integer|min:0',
            'has_wa_watermark'         => 'boolean',
            'has_ppob'         => 'boolean',
            'has_member'       => 'boolean',
            'has_employee'     => 'boolean',
            'has_attendance'   => 'boolean',
            'has_multi_branch' => 'boolean',
            'has_custom_layout' => 'boolean',
            'has_wa_notification' => 'boolean',
            'has_fnb_features'  => 'boolean',
            'has_ai_analyst'    => 'boolean',
            'has_ai_product_scan' => 'boolean',
            'max_ai_scan_monthly' => 'integer|min:-1',
            'has_shared_qris'   => 'boolean',
            'has_cash_reconciliation' => 'boolean',
            'has_report_sales'    => 'boolean',
            'has_report_po'       => 'boolean',
            'has_report_loyalty'  => 'boolean',
            'has_report_finance'  => 'boolean',
            'has_manual_transaction' => 'boolean',
            'has_kasbon'          => 'boolean',
            'has_personal_finance' => 'boolean',
            'has_product_bundling' => 'boolean',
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

        if (isset($data['coupon_code']) && $data['coupon_code']) {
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
            'coupon_code'    => $data['coupon_code'] ?? null,
            'start_date'     => now(),
            'end_date'       => $data['billing_cycle'] === 'monthly' ? now()->addMonth() : now()->addYear(),
            'status'         => 'pending',
            'payment_status' => 'unpaid',
        ]);

        $gateway = \App\Models\SystemSetting::getVal('active_payment_gateway') ?? 'duitku';

        if ($gateway === 'tripay') {
            $tripayMap = [
                'NQ' => 'QRIS',
                'BC' => 'BCAVA',
                'M2' => 'MANDIRIVA',
                'BR' => 'BRIVA',
                'BT' => 'PERMATAVA',
                'IR' => 'INDOMARET',
            ];
            
            $method = $data['payment_method'] ?? 'NQ';
            $tripayMethod = $tripayMap[$method] ?? $method;
            
            $tripay = app(\App\Services\TripayService::class);
            
            try {
                $tripayRes = $tripay->createInvoice([
                    'merchantOrderId' => $merchantRef,
                    'paymentAmount'   => (int) $finalAmount,
                    'productDetails'  => "Langganan {$plan->name} ({$data['billing_cycle']})",
                    'email'           => $tenant->email,
                    'phoneNumber'     => $tenant->phone ?? '',
                    'customerName'    => $tenant->name,
                    'paymentMethod'   => $tripayMethod,
                    'callbackUrl'     => url('/api/payment/tripay/callback'),
                    'returnUrl'       => 'https://inkasir.com/payment/success',
                ]);

                $subscription->update([
                    'payment_ref'  => $merchantRef,
                    'payment_data' => $tripayRes,
                    'payment_channel' => 'tripay_' . $tripayMethod,
                ]);

                return response()->json([
                    'subscription' => $subscription,
                    'payment'      => array_merge($tripayRes, [
                        'checkout_url' => $tripayRes['url'] ?? null,
                    ]),
                ]);
            } catch (\Exception $e) {
                $subscription->delete();
                return response()->json([
                    'message' => 'Gagal membuat link pembayaran Tripay: ' . $e->getMessage(),
                ], 422);
            }
        } elseif ($gateway === 'midtrans') {
            $midtrans = app(\App\Services\MidtransService::class);
            try {
                $midtransRes = $midtrans->createInvoice([
                    'merchantOrderId' => $merchantRef,
                    'paymentAmount'   => (int) $finalAmount,
                    'productDetails'  => "Langganan {$plan->name} ({$data['billing_cycle']})",
                    'email'           => $tenant->email,
                    'phoneNumber'     => $tenant->phone ?? '',
                    'customerName'    => $tenant->name,
                ]);

                $subscription->update([
                    'payment_ref'  => $merchantRef,
                    'payment_data' => $midtransRes,
                    'payment_channel' => 'midtrans',
                ]);

                return response()->json([
                    'subscription' => $subscription,
                    'payment'      => array_merge($midtransRes, [
                        'checkout_url' => $midtransRes['url'] ?? null,
                    ]),
                ]);
            } catch (\Exception $e) {
                $subscription->delete();
                return response()->json([
                    'message' => 'Gagal membuat link pembayaran Midtrans: ' . $e->getMessage(),
                ], 422);
            }
        } else {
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
                    'returnUrl'       => 'https://inkasir.com/payment/success',
                ], $settings);

                $subscription->update([
                    'payment_ref'  => $merchantRef,
                    'payment_data' => $duitkuRes,
                    'payment_channel' => 'duitku',
                ]);

                return response()->json([
                    'subscription' => $subscription,
                    'payment'      => array_merge($duitkuRes, [
                        'checkout_url' => $duitkuRes['url'] ?? null,
                    ]),
                ]);
            } catch (\Exception $e) {
                $subscription->delete();
                return response()->json([
                    'message' => 'Gagal membuat link pembayaran Duitku: ' . $e->getMessage(),
                ], 422);
            }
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
            
            $signatureValid = false;
            if (config('app.debug') && isset($data['signature']) && $data['signature'] === 'SIMULATE') {
                $signatureValid = true;
            } else {
                if ($merchantKey) {
                    $signatureValid = $this->duitku->validateCallbackSignature($data, $merchantKey);
                }
            }

            if (!$signatureValid) {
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
                        $this->sendModuleSuccessNotification($tenantModule);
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
            ->orWhereHas('payments', function ($query) use ($merchantRef) {
                $query->where('payment_data', 'like', '%"temp_ref":"' . $merchantRef . '"%');
            })
            ->first();

        if (!$transaction) {
            \Log::warning("Duitku Callback: Transaction not found for Order ID [{$merchantRef}]");
            return response()->json(['message' => 'Transaction not found'], 404);
        }

        if ($transaction->status === 'completed') {
            return response('SUCCESS', 200)->header('Content-Type', 'text/plain');
        }

        $tenant = $transaction->tenant;
        $paymentRecord = $transaction->payments()->first();
        $isShared = $paymentRecord && isset($paymentRecord->payment_data['is_shared']) && $paymentRecord->payment_data['is_shared'];

        $signatureValid = false;
        if (config('app.debug') && isset($data['signature']) && $data['signature'] === 'SIMULATE') {
            $signatureValid = true;
        } else {
            if ($isShared) {
                $superApiKey = \App\Models\SystemSetting::getVal('duitku_api_key');
                if (!empty($superApiKey)) {
                    $signatureValid = $this->duitku->validateCallbackSignature($data, $superApiKey);
                }
            } else {
                $settings = $tenant->settings ?? [];
                $creds = $this->duitku->getCredentials($settings);
                if (!empty($creds['api_key'])) {
                    $signatureValid = $this->duitku->validateCallbackSignature($data, $creds['api_key']);
                }
            }
        }

        if (!$signatureValid) {
            \Log::error("Duitku Callback Signature Verification Failed (POS Cashier)", ['payload' => $data]);
            return response()->json(['message' => 'Invalid signature'], 400);
        }

        if ($resultCode === '00') {
            $transaction->update(['status' => 'completed']);
            $posService = app(\App\Services\PosService::class);
            $posService->postCompletedPayment($transaction);

            $paymentRecord = $transaction->payments()->first();
            if ($paymentRecord) {
                $payData = $paymentRecord->payment_data ?? [];
                $payData['real_reference'] = $data['reference'] ?? null;
                $paymentRecord->update([
                    'reference' => $data['reference'] ?? $paymentRecord->reference,
                    'payment_data' => $payData
                ]);
            }

            if ($isShared && $tenant) {
                $tenant->increment('qris_balance', (float) $transaction->total);
            }
        } else {
            $transaction->update(['status' => 'failed']);
        }

        return response('SUCCESS', 200)->header('Content-Type', 'text/plain');
    }

    /**
     * Send payment success notification via WhatsApp using WhatsappService.
     */
    private function sendPaymentSuccessWhatsApp($subscription): void
    {
        try {
            $tenant = $subscription->tenant;
            if (!$tenant) return;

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

            $whatsappService = app(\App\Services\WhatsappService::class);
            $gateway = \App\Models\SystemSetting::getVal('whatsapp_gateway', 'inwhatsapp');

            if ($gateway === 'meta') {
                // Gunakan template sukses pembayaran resmi dari Meta (default nama template: 'payment_success', bahasa: 'id')
                $templateName = \App\Models\SystemSetting::getVal('meta_wa_template_payment_success_name', 'payment_success');
                $langCode = \App\Models\SystemSetting::getVal('meta_wa_template_payment_success_lang', 'id');
                
                $sent = $whatsappService->sendMetaTemplate(
                    $phone,
                    $templateName,
                    $langCode,
                    [
                        $ownerName,
                        $tenant->name,
                        $planName,
                        $subscription->billing_cycle === 'yearly' ? 'Tahunan' : 'Bulanan',
                        'Rp ' . number_format($subscription->final_amount, 0, ',', '.')
                    ], // Body parameters {{1}} s/d {{5}}
                    [], // No button parameters
                    []  // No header parameters (Header is static text: 'Pembayaran InKasir Berhasil')
                );
            } else {
                $template = \App\Models\SystemSetting::getVal('wa_template_payment_success');
                $message = \App\Models\SystemSetting::parseTemplate($template, [
                    'app_name' => $appName,
                    'owner_name' => $ownerName,
                    'store_name' => $tenant->name,
                    'plan_name' => $planName,
                    'billing_cycle' => $subscription->billing_cycle === 'yearly' ? 'Tahunan' : 'Bulanan',
                    'app_url' => $appUrl,
                ]);

                $sent = $whatsappService->sendMessage(
                    $phone,
                    $message,
                    'text',
                    null,
                    'superadmin'
                );
            }

            if ($sent) {
                \Log::info("Payment success WA notification sent via WhatsappService to {$phone}");
            } else {
                \Log::warning('WhatsappService payment success WA failed. Error: ' . ($whatsappService->getLastError() ?: 'Unknown'));
            }
        } catch (\Exception $e) {
            \Log::error('WhatsappService payment success notification exception: ' . $e->getMessage());
        }
    }

    /**
     * Send module activation success notification via WhatsApp using WhatsappService.
     */
    private function sendModuleSuccessWhatsApp($tenantModule): void
    {
        try {
            $tenant = $tenantModule->tenant;
            if (!$tenant) return;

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

            $whatsappService = app(\App\Services\WhatsappService::class);
            $sent = $whatsappService->sendMessage(
                $phone,
                $message,
                'text',
                null,
                'superadmin'
            );

            if ($sent) {
                \Log::info("Module activation success WA notification sent via WhatsappService to {$phone}");
            } else {
                \Log::warning('WhatsappService module success WA failed.');
            }
        } catch (\Exception $e) {
            \Log::error('WhatsappService module success notification exception: ' . $e->getMessage());
        }
    }

    /**
     * Send module activation success notification via WhatsApp and Email.
     */
    private function sendModuleSuccessNotification($tenantModule): void
    {
        $this->sendModuleSuccessWhatsApp($tenantModule);
        
        try {
            $tenant = $tenantModule->tenant;
            if ($tenant && !empty($tenant->email)) {
                \Illuminate\Support\Facades\Mail::to($tenant->email)->send(
                    new \App\Mail\ModuleSuccessMail($tenantModule)
                );
                \Log::info("Module activation success email sent to {$tenant->email}");
            }
        } catch (\Exception $e) {
            \Log::error('Failed to send module activation success email: ' . $e->getMessage());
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
                $q->where(function($nested) use ($request) {
                    $nested->whereHas('tenant', function($sub) use ($request) {
                        $sub->where('name', 'like', "%{$request->search}%")
                            ->orWhere('email', 'like', "%{$request->search}%");
                    })->orWhere('payment_ref', 'like', "%{$request->search}%");
                });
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

        $this->sendModuleSuccessNotification($tenantModule);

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

    /**
     * Show responsive payment simulation page in debug mode.
     */
    public function showSimulator(Request $request)
    {
        $ref = $request->query('ref');
        $amount = $request->query('amount', 0);
        $name = $request->query('name', 'Mitra InKasir');

        $html = "
        <!DOCTYPE html>
        <html lang='id'>
        <head>
            <meta charset='UTF-8'>
            <meta name='viewport' content='width=device-width, initial-scale=1.0'>
            <title>InKasir Payment Simulator</title>
            <link href='https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap' rel='stylesheet'>
            <style>
                body { font-family: 'Plus Jakarta Sans', sans-serif; background-color: #f1f5f9; color: #1e293b; margin: 0; display: flex; align-items: center; justify-content: center; min-height: 100vh; }
                .card { background: #ffffff; border-radius: 24px; box-shadow: 0 10px 30px rgba(0, 0, 0, 0.04); padding: 40px; width: 100%; max-width: 450px; box-sizing: border-box; text-align: center; border: 1px solid #e2e8f0; }
                .logo { font-size: 28px; font-weight: 800; color: #f06209; margin-bottom: 8px; }
                .badge { display: inline-block; background-color: #ffe4e6; color: #e11d48; padding: 6px 14px; border-radius: 9999px; font-size: 11px; font-weight: 800; text-transform: uppercase; margin-bottom: 24px; letter-spacing: 0.5px; }
                .title { font-size: 20px; font-weight: 800; margin-bottom: 24px; color: #0f172a; }
                .detail-box { background: #f8fafc; border-radius: 16px; padding: 24px; margin-bottom: 28px; text-align: left; font-size: 14px; border: 1px solid #e2e8f0; }
                .detail-row { display: flex; justify-content: space-between; margin-bottom: 14px; }
                .detail-row:last-child { margin-bottom: 0; padding-top: 14px; border-top: 1px dashed #cbd5e1; }
                .label { color: #64748b; font-weight: 500; }
                .value { font-weight: 600; color: #0f172a; }
                .amount { font-size: 20px; color: #f06209; font-weight: 800; }
                .btn { display: block; width: 100%; padding: 16px; border-radius: 14px; border: none; font-size: 15px; font-weight: 700; cursor: pointer; transition: all 0.2s ease; margin-bottom: 12px; }
                .btn-primary { background-color: #f06209; color: #ffffff; }
                .btn-primary:hover { background-color: #ea580c; transform: translateY(-1px); }
                .btn-primary:active { transform: translateY(0); }
                .btn-secondary { background-color: #f1f5f9; color: #475569; }
                .btn-secondary:hover { background-color: #e2e8f0; }
            </style>
        </head>
        <body>
            <div class='card'>
                <div class='logo'>InKasir</div>
                <div class='badge'>Simulator Gateway (Dev Mode)</div>
                <div class='title'>Konfirmasi Pembayaran</div>
                
                <div class='detail-box'>
                    <div class='detail-row'>
                        <span class='label'>Merchant / Toko</span>
                        <span class='value'>$name</span>
                    </div>
                    <div class='detail-row'>
                        <span class='label'>ID Order / Ref</span>
                        <span class='value'>$ref</span>
                    </div>
                    <div class='detail-row'>
                        <span class='label'>Jumlah Tagihan</span>
                        <span class='value amount'>Rp " . number_format($amount, 0, ',', '.') . "</span>
                    </div>
                </div>

                <button class='btn btn-primary' onclick='simulate(\"00\")'>Simulasikan Bayar Sukses</button>
                <button class='btn btn-secondary' onclick='simulate(\"01\")'>Simulasikan Batalkan</button>
            </div>

            <script>
                async function simulate(resultCode) {
                    const btn = document.querySelector('.btn-primary');
                    btn.disabled = true;
                    btn.innerText = 'Memproses Simulasi...';

                    try {
                        const response = await fetch('/api/payment/duitku/callback', {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                'Accept': 'application/json'
                            },
                            body: JSON.stringify({
                                merchantCode: 'MOCK',
                                amount: '$amount',
                                merchantOrderId: '$ref',
                                resultCode: resultCode,
                                signature: 'SIMULATE',
                                paymentCode: 'MOCK-PAY'
                            })
                        });

                        const text = await response.text();
                        if (response.ok && text.trim() === 'SUCCESS') {
                            alert(resultCode === '00' ? 'Pembayaran berhasil disimulasikan!' : 'Pembayaran dibatalkan!');
                            
                            // Redirect to success page or login
                            window.location.href = '" . config('app.frontend_url', 'http://localhost:5173') . "/login?registered=1';
                        } else {
                            alert('Gagal mengirim callback ke server: ' + text);
                            btn.disabled = false;
                            btn.innerText = 'Simulasikan Bayar Sukses';
                        }
                    } catch (e) {
                        alert('Error: ' + e.message);
                        btn.disabled = false;
                        btn.innerText = 'Simulasikan Bayar Sukses';
                    }
                }
            </script>
        </body>
        </html>
        ";

        return response($html)->header('Content-Type', 'text/html');
    }

    /**
     * Midtrans callback webhook handler.
     */
    public function midtransCallback(Request $request)
    {
        $data = $request->all();
        \Log::info("Midtrans Callback Payload: " . json_encode($data));

        $merchantRef = $data['order_id'] ?? null;
        $statusCode  = $data['status_code'] ?? null;
        $grossAmount = $data['gross_amount'] ?? null;
        $signatureKey = $data['signature_key'] ?? null;

        if (!$merchantRef) {
            return response()->json(['message' => 'Invalid callback data structure'], 400);
        }

        // Verify signature
        $serverKey = \App\Models\SystemSetting::getVal('midtrans_server_key');
        $stringToSign = $merchantRef . $statusCode . $grossAmount . $serverKey;
        $expectedSignature = hash('sha512', $stringToSign);

        if (!hash_equals($expectedSignature, $signatureKey)) {
            \Log::error("Midtrans Callback Signature Verification Failed", ['payload' => $data]);
            return response()->json(['message' => 'Invalid signature'], 400);
        }

        $transactionStatus = $data['transaction_status'] ?? '';
        $paymentType = $data['payment_type'] ?? '';

        $isSuccess = $transactionStatus === 'settlement' || $transactionStatus === 'capture';
        $isPending = $transactionStatus === 'pending';
        $isFailed = in_array($transactionStatus, ['deny', 'cancel', 'expire']);

        // Case 1: PPOB Topup
        if (str_starts_with($merchantRef, 'PPOB-TP-')) {
            $topup = \App\Models\PpobTopup::where('reference', $merchantRef)->first();
            if ($topup && $topup->status === 'pending') {
                if ($isSuccess) {
                    \Illuminate\Support\Facades\DB::transaction(function () use ($topup, $paymentType) {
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
                            'description'    => "Top Up Saldo PPOB (Midtrans - Ref: {$topup->reference})",
                            'reference_id'   => $topup->id,
                            'reference_type' => \App\Models\PpobTopup::class,
                        ]);

                        $topup->update([
                            'status' => 'success',
                            'payment_method' => 'midtrans',
                            'payment_data' => array_merge((array)$topup->payment_data, ['channel' => $paymentType])
                        ]);
                    });
                } elseif ($isFailed) {
                    $topup->update(['status' => 'failed']);
                }
            }
            return response('SUCCESS', 200)->header('Content-Type', 'text/plain');
        }

        // Case 2: Module Activation
        if (str_starts_with($merchantRef, 'MOD-')) {
            $tenantModule = \App\Models\TenantModule::where('payment_ref', $merchantRef)->first();
            if ($tenantModule) {
                if ($isSuccess) {
                    $durationDays = $tenantModule->billing_cycle === 'yearly' ? 365 : 30;
                    $tenantModule->update([
                        'status' => 'active',
                        'payment_status' => 'paid',
                        'payment_channel' => $paymentType,
                        'expires_at' => now()->addDays($durationDays),
                        'paid_at' => now(),
                    ]);
                    $this->sendModuleSuccessNotification($tenantModule);
                } elseif ($isFailed) {
                    $tenantModule->update([
                        'status' => 'inactive',
                        'payment_status' => 'failed',
                    ]);
                }
            }
            return response('SUCCESS', 200)->header('Content-Type', 'text/plain');
        }

        // Case 3: Tenant Subscription / Upgrade / Registration
        $subscription = TenantSubscription::where('payment_ref', $merchantRef)->first();
        if (!$subscription) {
            return response()->json(['message' => 'Subscription not found'], 404);
        }

        $isUpgrade = str_starts_with($merchantRef, 'UPG-');

        if ($isSuccess) {
            if ($isUpgrade) {
                TenantSubscription::where('tenant_id', $subscription->tenant_id)
                    ->where('id', '!=', $subscription->id)
                    ->whereIn('status', ['active', 'pending'])
                    ->update(['status' => 'cancelled']);
            }

            $subscription->update([
                'status'          => 'active',
                'payment_status'  => 'paid',
                'payment_channel' => $paymentType,
                'paid_at'         => now(),
            ]);
            $subscription->tenant->update(['status' => 'active']);

            if ($subscription->coupon_code) {
                $coupon = \App\Models\Coupon::where('code', $subscription->coupon_code)->first();
                if ($coupon) {
                    $coupon->increment('used_count');
                }
            }

            try {
                \App\Models\SalesCommission::calculateAndRecord($subscription);
            } catch (\Exception $e) {
                \Log::warning("Sales commission calculation failed: " . $e->getMessage());
            }

            $this->sendPaymentSuccessWhatsApp($subscription);

            try {
                Mail::to($subscription->tenant->email)->send(new PaymentSuccessMail($subscription));
            } catch (\Exception $e) {
                \Log::error("Midtrans success email sending failed: " . $e->getMessage());
            }
        } elseif ($isFailed) {
            $subscription->update(['status' => 'cancelled', 'payment_status' => 'unpaid']);
        }

        return response('SUCCESS', 200)->header('Content-Type', 'text/plain');
    }

    /**
     * Get payment info dynamically for manual bank transfer instruction page.
     */
    public function getPaymentInfo(Request $request)
    {
        $ref = $request->query('ref');

        if (!$ref) {
            return response()->json(['message' => 'Nomor referensi tagihan diperlukan.'], 400);
        }

        if (str_starts_with($ref, 'REG-') || str_starts_with($ref, 'UPG-') || str_starts_with($ref, 'SUB-')) {
            $subscription = TenantSubscription::with(['tenant', 'plan'])->where('payment_ref', $ref)->first();
            if (!$subscription) {
                return response()->json(['message' => 'Tagihan langganan tidak ditemukan.'], 404);
            }

            return response()->json([
                'type' => 'subscription',
                'store_name' => $subscription->tenant->name ?? 'Toko POS',
                'plan_name' => $subscription->plan->name ?? 'Paket Premium',
                'billing_cycle' => $subscription->billing_cycle,
                'amount' => $subscription->final_amount,
                'ref' => $subscription->payment_ref,
                'status' => $subscription->status,
                'payment_instructions' => \App\Models\SystemSetting::getVal('manual_payment_instructions'),
                'support_whatsapp' => \App\Models\SystemSetting::getVal('support_whatsapp'),
            ]);
        }

        if (str_starts_with($ref, 'MOD-')) {
            $tenantModule = \App\Models\TenantModule::with('tenant')->where('payment_ref', $ref)->first();
            if (!$tenantModule) {
                return response()->json(['message' => 'Tagihan modul tidak ditemukan.'], 404);
            }

            $modKey = $tenantModule->module_key;
            $modName = $modKey === 'inwhatsapp' ? 'InWhatsApp Gateway' : ($modKey === 'inabsen' ? 'InAbsen (Modul Absensi)' : ($modKey === 'inmarketplace' ? 'InMarketplace (E-Commerce)' : $modKey));

            return response()->json([
                'type' => 'module',
                'store_name' => $tenantModule->tenant->name ?? 'Toko POS',
                'module_name' => $modName,
                'billing_cycle' => $tenantModule->billing_cycle,
                'amount' => $tenantModule->final_amount,
                'ref' => $tenantModule->payment_ref,
                'status' => $tenantModule->status,
                'payment_instructions' => \App\Models\SystemSetting::getVal('manual_payment_instructions'),
                'support_whatsapp' => \App\Models\SystemSetting::getVal('support_whatsapp'),
            ]);
        }

        return response()->json(['message' => 'Format referensi tidak dikenali.'], 400);
    }

    /**
     * Tripay callback webhook handler.
     */
    public function tripayCallback(Request $request)
    {
        $rawJson = $request->getContent();
        $signature = $request->header('X-Callback-Signature');

        $privateKey = \App\Models\SystemSetting::getVal('tripay_private_key');
        
        $expectedSignature = hash_hmac('sha256', $rawJson, $privateKey);

        if (!hash_equals($expectedSignature, $signature)) {
            \Log::error("Tripay Callback Signature Verification Failed", [
                'received' => $signature,
                'expected' => $expectedSignature
            ]);
            return response()->json(['message' => 'Invalid signature'], 400);
        }

        $data = json_decode($rawJson, true);
        $merchantRef = $data['merchant_ref'] ?? null;
        $status      = $data['status'] ?? null;
        $paymentType = $data['payment_method'] ?? 'tripay';

        if (!$merchantRef) {
            return response()->json(['message' => 'Invalid callback data structure'], 400);
        }

        $isSuccess = $status === 'PAID';
        $isFailed = in_array($status, ['EXPIRED', 'FAILED']);

        // Case 1: PPOB Topup
        if (str_starts_with($merchantRef, 'PPOB-TP-')) {
            $topup = \App\Models\PpobTopup::where('reference', $merchantRef)->first();
            if ($topup && $topup->status === 'pending') {
                if ($isSuccess) {
                    \Illuminate\Support\Facades\DB::transaction(function () use ($topup, $paymentType) {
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
                            'description'    => "Top Up Saldo PPOB (Tripay - Ref: {$topup->reference})",
                            'reference_id'   => $topup->id,
                            'reference_type' => \App\Models\PpobTopup::class,
                        ]);

                        $topup->update([
                            'status' => 'success',
                            'payment_method' => 'tripay',
                            'payment_data' => array_merge((array)$topup->payment_data, ['channel' => $paymentType])
                        ]);
                    });
                } elseif ($isFailed) {
                    $topup->update(['status' => 'failed']);
                }
            }
            return response()->json(['success' => true]);
        }

        // Case 2: Module Activation
        if (str_starts_with($merchantRef, 'MOD-')) {
            $tenantModule = \App\Models\TenantModule::where('payment_ref', $merchantRef)->first();
            if ($tenantModule) {
                if ($isSuccess) {
                    $durationDays = $tenantModule->billing_cycle === 'yearly' ? 365 : 30;
                    $tenantModule->update([
                        'status' => 'active',
                        'payment_status' => 'paid',
                        'payment_channel' => $paymentType,
                        'expires_at' => now()->addDays($durationDays),
                        'paid_at' => now(),
                    ]);
                    $this->sendModuleSuccessNotification($tenantModule);
                } elseif ($isFailed) {
                    $tenantModule->update([
                        'status' => 'inactive',
                        'payment_status' => 'failed',
                    ]);
                }
            }
            return response()->json(['success' => true]);
        }

        // Case 4: POS Cashier checkout (using Super Admin's Tripay Key for qris_shared)
        $transaction = \App\Models\Transaction::where('transaction_code', $merchantRef)
            ->orWhereHas('payments', function ($query) use ($merchantRef) {
                $query->where('payment_data', 'like', '%"temp_ref":"' . $merchantRef . '"%');
            })
            ->first();

        if ($transaction) {
            if ($transaction->status === 'completed') {
                return response()->json(['success' => true]);
            }

            if ($isSuccess) {
                $transaction->update(['status' => 'completed']);
                $posService = app(\App\Services\PosService::class);
                $posService->postCompletedPayment($transaction);

                // Increment tenant's QRIS balance since it used shared QRIS
                $paymentRecord = $transaction->payments()->first();
                if ($paymentRecord) {
                    $payData = $paymentRecord->payment_data ?? [];
                    $payData['real_reference'] = $data['reference'] ?? null;
                    $paymentRecord->update([
                        'reference' => $data['reference'] ?? $paymentRecord->reference,
                        'payment_data' => $payData
                    ]);
                }

                $isShared = $paymentRecord && isset($paymentRecord->payment_data['is_shared']) && $paymentRecord->payment_data['is_shared'];
                if ($isShared && $transaction->tenant) {
                    $transaction->tenant->increment('qris_balance', (float) $transaction->total);
                }
            } elseif ($isFailed) {
                $transaction->update(['status' => 'failed']);
            }

            return response()->json(['success' => true]);
        }

        // Case 3: Tenant Subscription / Upgrade / Registration
        $subscription = TenantSubscription::where('payment_ref', $merchantRef)->first();
        if (!$subscription) {
            return response()->json(['message' => 'Subscription not found'], 404);
        }

        $isUpgrade = str_starts_with($merchantRef, 'UPG-');

        if ($isSuccess) {
            if ($isUpgrade) {
                TenantSubscription::where('tenant_id', $subscription->tenant_id)
                    ->where('id', '!=', $subscription->id)
                    ->whereIn('status', ['active', 'pending'])
                    ->update(['status' => 'cancelled']);
            }

            $subscription->update([
                'status'          => 'active',
                'payment_status'  => 'paid',
                'payment_channel' => $paymentType,
                'paid_at'         => now(),
            ]);
            $subscription->tenant->update(['status' => 'active']);

            if ($subscription->coupon_code) {
                $coupon = \App\Models\Coupon::where('code', $subscription->coupon_code)->first();
                if ($coupon) {
                    $coupon->increment('used_count');
                }
            }

            try {
                \App\Models\SalesCommission::calculateAndRecord($subscription);
            } catch (\Exception $e) {
                \Log::warning("Sales commission calculation failed: " . $e->getMessage());
            }

            $this->sendPaymentSuccessWhatsApp($subscription);

            try {
                Mail::to($subscription->tenant->email)->send(new PaymentSuccessMail($subscription));
            } catch (\Exception $e) {
                \Log::error("Tripay success email sending failed: " . $e->getMessage());
            }
        } elseif ($isFailed) {
            $subscription->update(['status' => 'cancelled', 'payment_status' => 'unpaid']);
        }

        return response()->json(['success' => true]);
    }
}
