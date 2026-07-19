<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\SubscriptionPlan;
use App\Models\TenantSubscription;
use App\Services\DuitkuService;
use Illuminate\Support\Facades\Log;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class LicenseController extends Controller
{
    /**
     * Resolve tenant ID dari user yang sedang login.
     */
    private function resolveTenantId(Request $request): ?int
    {
        $user     = $request->user();
        $tenantId = $user->tenant_id;
        if (!$tenantId) {
            $employee = \App\Models\Employee::where('user_id', $user->id)->first();
            $tenantId = $employee?->tenant_id;
        }
        return $tenantId ? (int) $tenantId : null;
    }

    /**
     * GET /api/admin/license
     * Info langganan aktif tenant saat ini.
     */
    public function show(Request $request)
    {
        $tenantId = $this->resolveTenantId($request);
        if (!$tenantId) {
            return response()->json(['message' => 'Tenant tidak ditemukan.'], 404);
        }

        $tenant = \App\Models\Tenant::findOrFail($tenantId);

        // Cari langganan aktif atau trial terbaru
        $subscription = TenantSubscription::with('plan')
            ->where('tenant_id', $tenantId)
            ->whereIn('status', ['active', 'pending'])
            ->orderByDesc('created_at')
            ->first();

        if (!$subscription) {
            // Tidak ada subscription sama sekali
            return response()->json([
                'has_subscription' => false,
                'tenant_status'    => $tenant->status,
            ]);
        }

        $plan        = $subscription->plan;
        $startDate   = \Carbon\Carbon::parse($subscription->start_date)->startOfDay();
        $endDate     = \Carbon\Carbon::parse($subscription->end_date)->endOfDay();
        $today       = now();

        $totalDays   = $startDate->diffInDays($endDate) ?: 1;
        $daysUsed    = $startDate->diffInDays($today);
        $daysRemaining = max(0, $today->diffInDays($endDate, false)); // false = future only

        $progressPercent = min(100, round(($daysUsed / $totalDays) * 100));
        $isExpired       = $daysRemaining <= 0;

        $hasInabsen = \App\Models\TenantModule::where('tenant_id', $tenantId)
            ->where('module_key', 'inabsen')
            ->first()?->isActive() ?? false;

        $maxAiScan  = (int) ($plan?->max_ai_scan_monthly ?? 0);
        $aiScanUsed = (int) ($subscription->ai_scan_used ?? 0);

        // Auto-reset check
        $resetAt = $subscription->ai_scan_reset_at;
        if ($resetAt && now()->greaterThan($resetAt)) {
            $aiScanUsed = 0; // show 0 in response — actual reset happens on next scan
        }

        $aiScanRemaining = $maxAiScan === -1 ? -1 : max(0, $maxAiScan - $aiScanUsed);

        return response()->json([
            'has_subscription'  => true,
            'tenant_status'     => $tenant->status,
            'subscription'      => [
                'id'              => $subscription->id,
                'status'          => $subscription->status,
                'payment_status'  => $subscription->payment_status,
                'billing_cycle'   => $subscription->billing_cycle,
                'start_date'      => $startDate->format('d M Y'),
                'end_date'        => $endDate->format('d M Y'),
                'days_remaining'  => (int) $daysRemaining,
                'total_days'      => (int) $totalDays,
                'days_used'       => (int) $daysUsed,
                'progress_percent'=> $progressPercent,
                'is_expired'      => $isExpired,
                'amount'          => (float) $subscription->amount,
                'final_amount'    => (float) $subscription->final_amount,
                'checkout_url'    => $subscription->payment_data['url'] ?? null,
            ],
            'ai_scan' => [
                'max'       => $maxAiScan,
                'used'      => $aiScanUsed,
                'remaining' => $aiScanRemaining,
                'reset_at'  => $subscription->ai_scan_reset_at?->format('d M Y'),
                'unlimited' => $maxAiScan === -1,
            ],
            'plan' => $plan ? [
                'id'              => $plan->id,
                'name'            => $plan->name,
                'slug'            => $plan->slug,
                'description'     => $plan->description,
                'price_monthly'   => (float) $plan->price_monthly,
                'price_yearly'    => (float) $plan->price_yearly,
                'max_branches'    => $plan->max_branches,
                'max_users'       => $plan->max_users,
                'max_products'    => $plan->max_products,
                'max_transactions_monthly' => $plan->max_transactions_monthly,
                'max_report_history_days'  => $plan->max_report_history_days,
                'max_wa_daily_limit'       => $plan->max_wa_daily_limit,
                'has_wa_watermark'         => (bool) $plan->has_wa_watermark,
                'has_ppob'        => false,
                'has_member'      => $plan->has_member,
                'has_employee'    => $plan->has_employee,
                'has_attendance'  => (bool) ($plan->has_employee ? $hasInabsen : false),
                'has_multi_branch'=> $plan->has_multi_branch,
                'has_custom_layout' => $plan->has_custom_layout,
                'has_wa_notification' => $plan->has_wa_notification,
                'has_fnb_features' => $plan->has_fnb_features,
                'has_ai_analyst'   => $plan->has_ai_analyst,
                'has_ai_product_scan' => (bool) $plan->has_ai_product_scan,
                'max_ai_scan_monthly' => (int) ($plan->max_ai_scan_monthly ?? 0),
                'has_cash_reconciliation' => (bool) $plan->has_cash_reconciliation,
                'has_report_sales'    => (bool) $plan->has_report_sales,
                'has_report_po'       => (bool) $plan->has_report_po,
                'has_report_loyalty'  => (bool) $plan->has_report_loyalty,
                'has_report_finance'  => (bool) $plan->has_report_finance,
                'has_manual_transaction' => (bool) $plan->has_manual_transaction,
                'has_kasbon'          => (bool) $plan->has_kasbon,
                'has_personal_finance' => (bool) $plan->has_personal_finance,
                'has_product_bundling' => (bool) $plan->has_product_bundling,
                'features'        => is_array($plan->features) ? $plan->features : json_decode($plan->features ?? '[]', true),
            ] : null,
        ]);
    }

    /**
     * GET /api/admin/license/upgrade-options
     * Daftar paket yang bisa di-upgrade beserta kalkulasi prorate.
     */
    public function upgradeOptions(Request $request)
    {
        $tenantId = $this->resolveTenantId($request);
        if (!$tenantId) {
            return response()->json(['message' => 'Tenant tidak ditemukan.'], 404);
        }

        // Langganan aktif saat ini
        $current = TenantSubscription::with('plan')
            ->where('tenant_id', $tenantId)
            ->whereIn('status', ['active', 'pending'])
            ->orderByDesc('created_at')
            ->first();

        $currentPlanPrice = 0;
        $daysRemaining    = 0;
        $totalDays        = 30;
        $currentSortOrder = -1;

        if ($current) {
            $startDate     = \Carbon\Carbon::parse($current->start_date)->startOfDay();
            $endDate       = \Carbon\Carbon::parse($current->end_date)->endOfDay();
            $today         = now();
            $totalDays     = max(1, $startDate->diffInDays($endDate));
            $daysRemaining = max(0, $today->diffInDays($endDate, false));

            // Harga harian paket lama berdasarkan billing cycle
            $cyclePrice       = $current->billing_cycle === 'yearly'
                ? ($current->plan?->price_yearly ?? 0)
                : ($current->plan?->price_monthly ?? 0);
            $currentPlanPrice = $cyclePrice;
            if ($daysRemaining <= 0) {
                $currentSortOrder = -1;
            } else {
                $currentSortOrder = $current->plan?->sort_order ?? -1;
            }
        }

        // Nilai sisa paket lama (kredit)
        $remainingValue = $totalDays > 0
            ? round(($daysRemaining / $totalDays) * $currentPlanPrice)
            : 0;

        // Ambil semua paket aktif selain paket aktif saat ini
        $currentPlanId = $current?->plan_id;
        $allPlans = SubscriptionPlan::where('is_active', true)
            ->when($currentPlanId, function ($query) use ($currentPlanId) {
                return $query->where('id', '!=', $currentPlanId);
            })
            ->orderBy('sort_order', 'asc')
            ->get();

        $options = $allPlans->map(function ($plan) use ($remainingValue, $daysRemaining, $currentSortOrder) {
            $prorateMonthly = max(0, round($plan->price_monthly - $remainingValue));
            $prorateYearly  = max(0, round($plan->price_yearly  - $remainingValue));

            return [
                'id'              => $plan->id,
                'name'            => $plan->name,
                'slug'            => $plan->slug,
                'description'     => $plan->description,
                'price_monthly'   => (float) $plan->price_monthly,
                'price_yearly'    => (float) $plan->price_yearly,
                'prorate_monthly' => $prorateMonthly,
                'prorate_yearly'  => $prorateYearly,
                'type'            => ($currentSortOrder === -1 || $plan->sort_order > $currentSortOrder) ? 'upgrade' : 'downgrade',
                'credit_applied'  => (float) $remainingValue,
                'max_branches'    => $plan->max_branches,
                'max_users'       => $plan->max_users,
                'max_products'    => $plan->max_products,
                'max_transactions_monthly' => $plan->max_transactions_monthly,
                'max_report_history_days'  => $plan->max_report_history_days,
                'max_wa_daily_limit'       => $plan->max_wa_daily_limit,
                'has_wa_watermark'         => (bool) $plan->has_wa_watermark,
                'has_ppob'        => false,
                'has_member'      => $plan->has_member,
                'has_employee'    => $plan->has_employee,
                'has_attendance'  => false,
                'has_multi_branch'=> $plan->has_multi_branch,
                'has_custom_layout' => $plan->has_custom_layout,
                'has_wa_notification' => $plan->has_wa_notification,
                'has_fnb_features' => $plan->has_fnb_features,
                'has_ai_analyst'   => $plan->has_ai_analyst,
                'has_ai_product_scan' => (bool) $plan->has_ai_product_scan,
                'max_ai_scan_monthly' => (int) ($plan->max_ai_scan_monthly ?? 0),
                'has_cash_reconciliation' => (bool) $plan->has_cash_reconciliation,
                'has_report_sales'    => (bool) $plan->has_report_sales,
                'has_report_po'       => (bool) $plan->has_report_po,
                'has_report_loyalty'  => (bool) $plan->has_report_loyalty,
                'has_report_finance'  => (bool) $plan->has_report_finance,
                'has_manual_transaction' => (bool) $plan->has_manual_transaction,
                'has_kasbon'          => (bool) $plan->has_kasbon,
                'has_personal_finance' => (bool) $plan->has_personal_finance,
                'has_product_bundling' => (bool) $plan->has_product_bundling,
                'features'        => is_array($plan->features) ? $plan->features : json_decode($plan->features ?? '[]', true),
            ];
        });

        return response()->json([
            'current_plan_remaining_value' => (float) $remainingValue,
            'days_remaining'               => (int) $daysRemaining,
            'upgrade_options'              => $options,
        ]);
    }

    /**
     * POST /api/admin/license/upgrade
     * Inisiasi upgrade paket dengan kalkulasi prorate via Tripay.
     */
    public function upgrade(Request $request, DuitkuService $duitku)
    {
        $tenantId = $this->resolveTenantId($request);
        if (!$tenantId) {
            return response()->json(['message' => 'Tenant tidak ditemukan.'], 404);
        }

        $data = $request->validate([
            'plan_id'        => 'required|exists:subscription_plans,id',
            'billing_cycle'  => 'required|in:monthly,yearly',
            'payment_method' => 'nullable|string',
            'coupon_code'    => 'nullable|string|max:50',
            'frontend_url'   => 'nullable|string|url',
        ]);

        $tenant  = \App\Models\Tenant::findOrFail($tenantId);
        $newPlan = SubscriptionPlan::findOrFail($data['plan_id']);

        // Harga penuh paket baru
        $fullAmount = $data['billing_cycle'] === 'yearly'
            ? (float) $newPlan->price_yearly
            : (float) $newPlan->price_monthly;

        // Cari langganan aktif saat ini untuk hitung kredit sisa
        $current = TenantSubscription::with('plan')
            ->where('tenant_id', $tenantId)
            ->whereIn('status', ['active', 'pending'])
            ->orderByDesc('created_at')
            ->first();

        $remainingValue = 0;
        if ($current) {
            $startDate     = \Carbon\Carbon::parse($current->start_date)->startOfDay();
            $endDate       = \Carbon\Carbon::parse($current->end_date)->endOfDay();
            $totalDays     = max(1, $startDate->diffInDays($endDate));
            $daysRemaining = max(0, now()->diffInDays($endDate, false));

            $cyclePrice     = $current->billing_cycle === 'yearly'
                ? ($current->plan?->price_yearly ?? 0)
                : ($current->plan?->price_monthly ?? 0);
            $remainingValue = round(($daysRemaining / $totalDays) * $cyclePrice);
        }

        // Harga prorate = harga baru - kredit sisa
        $prorateAmount = max(0, round($fullAmount - $remainingValue));

        // Hitung diskon kupon jika diinput
        $couponDiscount = 0;
        $coupon = null;
        if (!empty($data['coupon_code'])) {
            $coupon = \App\Models\Coupon::where('code', $data['coupon_code'])
                ->where('is_active', true)
                ->first();
            if (!$coupon) {
                return response()->json(['message' => 'Kupon diskon tidak ditemukan atau sudah tidak aktif.'], 422);
            }
            if (!$coupon->isValid($prorateAmount)) {
                return response()->json(['message' => 'Kupon diskon tidak memenuhi syarat minimum pembelian atau sudah kadaluarsa.'], 422);
            }
            $couponDiscount = $coupon->calculateDiscount($prorateAmount);
        }

        $finalAmount = max(0, round($prorateAmount - $couponDiscount));

        // Durasi langganan baru (30 h / 365 h dari sekarang)
        $durationDays = $data['billing_cycle'] === 'yearly' ? 365 : 30;

        // Merchant ref unik
        $merchantRef = 'UPG-' . $tenantId . '-' . time();

        // Buat record subscription baru dengan status pending
        $newSubscription = TenantSubscription::create([
            'tenant_id'      => $tenantId,
            'plan_id'        => $newPlan->id,
            'billing_cycle'  => $data['billing_cycle'],
            'amount'         => $fullAmount,
            'discount_amount'=> $remainingValue + $couponDiscount,
            'final_amount'   => $finalAmount,
            'coupon_code'    => $coupon ? $coupon->code : null,
            'start_date'     => now(),
            'end_date'       => now()->addDays($durationDays),
            'status'         => 'pending',
            'payment_status' => 'unpaid',
            'payment_ref'    => $merchantRef,
        ]);

        $currentSortOrder = $current?->plan?->sort_order ?? -1;
        $isUpgrade = ($currentSortOrder === -1 || $newPlan->sort_order > $currentSortOrder);
        $actionWord = $isUpgrade ? 'Upgrade' : 'Downgrade';

        // Jika finalAmount = 0 (gratis upgrade/downgrade), langsung aktifkan tanpa Duitku
        if ($finalAmount == 0) {
            if ($current) {
                $current->update(['status' => 'cancelled']);
            }
            $newSubscription->update([
                'status'         => 'active',
                'payment_status' => 'paid',
            ]);
            $tenant->update(['status' => 'active']);

            if ($coupon) {
                $coupon->increment('used_count');
            }

            return response()->json([
                'message'   => "{$actionWord} paket berhasil! Paket baru sudah aktif.",
                'free'      => true,
                'plan_name' => $newPlan->name,
            ]);
        }

        // Hit Payment Gateway untuk buat payment link
        $gateway = \App\Models\SystemSetting::resolveActiveGateway($request->input('payment_gateway') ?? $request->input('payment_method'));
        try {
            $checkoutUrl = null;
            if ($gateway === 'midtrans') {
                $midtrans = app(\App\Services\MidtransService::class);
                $midtransRes = $midtrans->createInvoice([
                    'merchantOrderId' => $merchantRef,
                    'paymentAmount'   => (int) $finalAmount,
                    'productDetails'  => "{$actionWord} ke {$newPlan->name} ({$data['billing_cycle']}) - Prorate",
                    'email'           => $tenant->email,
                    'phoneNumber'     => $tenant->phone ?? '',
                    'customerName'    => $tenant->name,
                ]);
                $newSubscription->update(['payment_data' => $midtransRes]);
                $checkoutUrl = $midtransRes['url'] ?? null;
            } elseif ($gateway === 'tripay') {
                $tripay = app(\App\Services\TripayService::class);
                $requestedMethod = $request->input('payment_gateway') ?? $request->input('payment_method');
                $tripayMethod = 'QRIS';
                if ($requestedMethod && str_starts_with($requestedMethod, 'tripay_')) {
                    $tripayMethod = substr($requestedMethod, 7);
                }
                $tripayRes = $tripay->createInvoice([
                    'merchantOrderId' => $merchantRef,
                    'paymentAmount'   => (int) $finalAmount,
                    'productDetails'  => "{$actionWord} ke {$newPlan->name} ({$data['billing_cycle']}) - Prorate",
                    'email'           => $tenant->email,
                    'phoneNumber'     => $tenant->phone ?? '',
                    'customerName'    => $tenant->name,
                    'paymentMethod'   => $tripayMethod,
                    'callbackUrl'     => url('/api/payment/tripay/callback'),
                    'returnUrl'       => $this->getFrontendUrl($request) . '/admin/settings/license',
                ]);
                $newSubscription->update(['payment_data' => $tripayRes]);
                $checkoutUrl = $tripayRes['url'] ?? null;
            } elseif ($gateway === 'duitku') {
                $settings = [
                    'duitku_merchant_code' => \App\Models\SystemSetting::getVal('duitku_merchant_code'),
                    'duitku_api_key'       => \App\Models\SystemSetting::getVal('duitku_api_key'),
                    'duitku_sandbox'       => \App\Models\SystemSetting::getVal('duitku_sandbox'),
                ];

                $duitkuRes = $duitku->createInvoice([
                    'merchantOrderId' => $merchantRef,
                    'paymentAmount'   => (int) $finalAmount,
                    'productDetails'  => "{$actionWord} ke {$newPlan->name} ({$data['billing_cycle']}) - Prorate",
                    'email'           => $tenant->email,
                    'phoneNumber'     => $tenant->phone ?? '',
                    'paymentMethod'   => $data['payment_method'] ?? '',
                    'callbackUrl'     => url('/api/payment/duitku/callback'),
                    'returnUrl'       => $this->getFrontendUrl($request) . '/admin/settings/license',
                ], $settings);

                $newSubscription->update(['payment_data' => $duitkuRes]);
                $checkoutUrl = $checkoutUrl = $duitkuRes['url'] ?? null;
            } else {
                // Manual Transfer
                $checkoutUrl = config('app.frontend_url') . "/payment/manual?ref={$merchantRef}";
            }

            return response()->json([
                'message'          => 'Link pembayaran berhasil dibuat.',
                'checkout_url'     => $checkoutUrl,
                'merchant_ref'     => $merchantRef,
                'prorate_amount'   => $prorateAmount,
                'full_amount'      => $fullAmount,
                'credit_applied'   => $remainingValue,
                'plan_name'        => $newPlan->name,
                'billing_cycle'    => $data['billing_cycle'],
                'subscription_id'  => $newSubscription->id,
            ]);
        } catch (\Exception $e) {
            $newSubscription->delete();
            return response()->json([
                'message' => 'Gagal membuat link pembayaran: ' . $e->getMessage(),
            ], 500);
        }
    }

    public function paymentChannels()
    {
        $channels = [];

        if (\App\Models\SystemSetting::getVal('payment_gateway_duitku_enabled', '1') === '1') {
            $channels[] = [
                'code'  => 'duitku',
                'name'  => 'Duitku Gateway (Otomatis)',
                'image' => 'https://www.duitku.com/wp-content/uploads/2019/08/logo-duitku-1.png'
            ];
        }

        if (\App\Models\SystemSetting::getVal('payment_gateway_midtrans_enabled', '0') === '1') {
            $channels[] = [
                'code'  => 'midtrans',
                'name'  => 'Midtrans Gateway (Otomatis)',
                'image' => 'https://docs.midtrans.com/asset/image/logo-midtrans.png'
            ];
        }

        if (\App\Models\SystemSetting::getVal('payment_gateway_tripay_enabled', '0') === '1') {
            $tripay = app(\App\Services\TripayService::class);
            $tripayChannels = $tripay->getPaymentChannels();

            if (!empty($tripayChannels)) {
                foreach ($tripayChannels as $ch) {
                    if ($ch['active'] ?? false) {
                        $channels[] = [
                            'code'  => 'tripay_' . $ch['code'],
                            'name'  => 'Tripay - ' . $ch['name'],
                            'image' => $ch['icon_url'] ?? 'https://tripay.co.id/assets/images/logo.png',
                            'group' => $ch['group'] ?? 'Tripay',
                        ];
                    }
                }
            } else {
                $channels[] = [
                    'code'  => 'tripay',
                    'name'  => 'Tripay Gateway (Otomatis)',
                    'image' => 'https://tripay.co.id/assets/images/logo.png'
                ];
            }
        }

        if (\App\Models\SystemSetting::getVal('payment_gateway_manual_enabled', '1') === '1') {
            $channels[] = [
                'code'  => 'manual',
                'name'  => 'Transfer Bank Manual',
                'image' => null
            ];
        }

        return response()->json($channels);
    }
}
