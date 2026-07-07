<?php

namespace App\Http\Controllers\Api\Public;

use App\Http\Controllers\Controller;
use App\Models\SubscriptionPlan;
use App\Models\SystemSetting;
use App\Models\Tenant;
use App\Models\User;
use App\Models\Category;
use App\Models\Product;
use App\Models\Stock;
use App\Models\Transaction;
use App\Models\TransactionItem;
use App\Models\TransactionPayment;
use App\Models\Member;
use App\Models\ProductVariant;
use App\Models\StockMutation;
use App\Services\InMarketplaceSyncService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\Rules\Password;

class RegistrationController extends Controller
{
    /**
     * GET /api/public/plans
     * Daftar paket berlangganan yang aktif dan publik.
     */
    public function plans()
    {
        $plans = SubscriptionPlan::where('is_active', true)
            ->orderBy('sort_order', 'asc')
            ->orderBy('price_monthly', 'asc')
            ->get()
            ->map(function ($plan) {
                return [
                    'id'               => $plan->id,
                    'name'             => $plan->name,
                    'slug'             => $plan->slug,
                    'description'      => $plan->description,
                    'price_monthly'    => (float) $plan->price_monthly,
                    'price_yearly'     => (float) $plan->price_yearly,
                    'max_branches'     => $plan->max_branches,
                    'max_users'        => $plan->max_users,
                    'max_products'     => $plan->max_products,
                    'has_ppob'         => $plan->has_ppob,
                    'has_member'       => $plan->has_member,
                    'has_employee'     => $plan->has_employee,
                    'has_multi_branch' => $plan->has_multi_branch,
                    'has_custom_layout' => $plan->has_custom_layout,
                    'has_wa_notification' => $plan->has_wa_notification,
                    'has_fnb_features' => $plan->has_fnb_features,
                    'has_ai_analyst'   => $plan->has_ai_analyst,
                    'features'         => is_array($plan->features) ? $plan->features : json_decode($plan->features ?? '[]', true),
                ];
            });

        return response()->json($plans);
    }

    /**
     * GET /api/public/payment-channels
     */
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

    /**
     * POST /api/public/register
     * Pendaftaran mandiri owner toko baru (requires OTP verified).
     * - Paket gratis (price=0): langsung aktif, return success
     * - Paket berbayar:         buat subscription pending, kembalikan checkout_url Tripay
     */
    public function register(Request $request)
    {
        $data = $request->validate([
            // Informasi Toko
            'store_name'     => 'required|string|max:255',
            'store_phone'    => 'required|string|max:20',
            'store_address'  => 'nullable|string|max:500',
            'business_type'  => 'nullable|in:retail,fnb,salon,other',
            // Informasi Owner / User
            'owner_name'     => 'required|string|max:255',
            'email'          => 'required|email|unique:users,email',
            'password'       => ['required', 'confirmed', Password::min(8)],
            // OTP
            'otp_channel'    => 'required|in:email,whatsapp',
            'otp_identifier' => 'required|string|max:255',
            // Plan
            'plan_id'        => 'required|exists:subscription_plans,id',
            'billing_cycle'  => 'required|in:monthly,yearly',
            'referral_code'  => 'nullable|string|max:50',
            'coupon_code'    => 'nullable|string|max:50',
        ]);

        // ── Verifikasi OTP ────────────────────────────────────────
        $otpUsed = \App\Models\OtpVerification::where('identifier', $data['otp_identifier'])
            ->where('channel',  $data['otp_channel'])
            ->where('purpose',  'registration')
            ->where('is_used',  true)
            ->where('updated_at', '>=', now()->subMinutes(30))
            ->latest()
            ->first();

        if (!$otpUsed) {
            return response()->json([
                'message' => 'Verifikasi OTP diperlukan. Silakan verifikasi kode OTP terlebih dahulu.',
                'errors'  => ['otp' => ['OTP belum diverifikasi atau sudah kadaluarsa.']],
            ], 422);
        }

        // ── 0. Validasi Kupon Diskon Terlebih Dahulu ─────────────────────────
        $discountAmount = 0;
        $coupon = null;

        $plan = SubscriptionPlan::find($data['plan_id']);
        if (!$plan) {
            return response()->json([
                'message' => 'Paket langganan tidak ditemukan.',
                'errors'  => ['plan_id' => ['Paket tidak valid.']],
            ], 422);
        }

        $billingCycle = $data['billing_cycle'];
        $planPrice = $billingCycle === 'yearly' ? (float) $plan->price_yearly : (float) $plan->price_monthly;

        if (!empty($data['coupon_code'])) {
            $coupon = \App\Models\Coupon::where('code', $data['coupon_code'])
                ->where('is_active', true)
                ->first();
            if (!$coupon) {
                return response()->json([
                    'message' => 'Kupon diskon tidak ditemukan atau sudah dinonaktifkan.',
                    'errors'  => ['coupon_code' => ['Kupon tidak valid.']],
                ], 422);
            }
            if (!$coupon->isValid($planPrice)) {
                return response()->json([
                    'message' => 'Kupon diskon tidak memenuhi syarat minimum pembelian atau sudah kadaluarsa.',
                    'errors'  => ['coupon_code' => ['Kupon tidak dapat digunakan saat ini.']],
                ], 422);
            }
            $discountAmount = $coupon->calculateDiscount($planPrice);
        }

        $finalPrice = max(0, $planPrice - $discountAmount);

        try {
            DB::beginTransaction();

            $hasTrial  = $plan->has_trial;
            $trialDays = ($plan->trial_days > 0) ? $plan->trial_days : 14;

            // Hanya butuh bayar jika finalPrice > 0 DAN paket tidak memiliki masa trial gratis
            $requiresPayment = ($finalPrice > 0) && !$hasTrial;

            // Tentukan status tenant awal
            $tenantStatus = 'trial';
            if ($requiresPayment) {
                $tenantStatus = 'expired';
            } elseif (!$hasTrial && $finalPrice == 0) {
                $tenantStatus = 'active';
            }

            // Cari sales dari referral_code jika diinput
            $referredBySalesId = null;
            $usedReferralCode = null;
            if (!empty($data['referral_code']) && \App\Models\SystemSetting::getVal('sales_system_enabled', '1') === '1') {
                $salesProfile = \App\Models\SalesProfile::where('referral_code', $data['referral_code'])
                    ->where('is_active', true)
                    ->first();
                if ($salesProfile) {
                    $referredBySalesId = $salesProfile->user_id;
                    $usedReferralCode = $salesProfile->referral_code;
                }
            }

            // 1. Buat Tenant (Toko) dengan slug unik
            $tenant = Tenant::create([
                'name'     => $data['store_name'],
                'slug'     => \Illuminate\Support\Str::slug($data['store_name']) . '-' . \Illuminate\Support\Str::random(4),
                'phone'    => $data['store_phone'],
                'address'  => $data['store_address'] ?? null,
                'email'    => $data['email'],
                'status'   => $tenantStatus,
                'settings' => [
                    'business_type' => $data['business_type'] ?? 'retail',
                ],
                'referred_by_sales_id' => $referredBySalesId,
                'referral_code'        => $usedReferralCode,
            ]);

            // 1.5. Buat Cabang Utama (MAIN Branch)
            $branch = $tenant->branches()->create([
                'name'      => 'Cabang Utama',
                'code'      => 'MAIN',
                'is_main'   => true,
                'is_active' => true,
            ]);

            // 2. Buat User (owner) dan kaitkan dengan Cabang Utama
            $user = User::create([
                'name'      => $data['owner_name'],
                'email'     => $data['email'],
                'password'  => Hash::make($data['password']),
                'tenant_id' => $tenant->id,
                'branch_id' => $branch->id,
            ]);

            // 3. Assign role 'admin'
            if (method_exists($user, 'assignRole')) {
                $user->assignRole('admin');
            } else {
                DB::table('model_has_roles')->insert([
                    'role_id'    => DB::table('roles')->where('name', 'admin')->value('id'),
                    'model_type' => User::class,
                    'model_id'   => $user->id,
                ]);
            }

            if ($requiresPayment) {
                // ── BUKAN TRIAL & PAKET BERBAYAR → TRIPAY ───────────
                $durationDays = $billingCycle === 'yearly' ? 365 : 30;
                $merchantRef  = 'REG-' . $tenant->id . '-' . time();

                $subscription = $tenant->subscriptions()->create([
                    'plan_id'         => $plan->id,
                    'billing_cycle'   => $billingCycle,
                    'amount'          => $planPrice,
                    'discount_amount' => $discountAmount,
                    'final_amount'    => $finalPrice,
                    'coupon_code'     => $coupon ? $coupon->code : null,
                    'start_date'      => now(),
                    'end_date'        => now()->addDays($durationDays),
                    'status'          => 'pending',
                    'payment_status'  => 'unpaid',
                    'payment_ref'     => $merchantRef,
                ]);

                DB::commit();

                // Hit Payment Gateway untuk generate checkout_url
                $checkoutUrl = null;
                $gateway = \App\Models\SystemSetting::resolveActiveGateway($request->input('payment_gateway') ?? $request->input('payment_method'));
                try {
                    if ($gateway === 'midtrans') {
                        $midtrans = app(\App\Services\MidtransService::class);
                        $midtransRes = $midtrans->createInvoice([
                            'merchantOrderId' => $merchantRef,
                            'paymentAmount'   => (int) $finalPrice,
                            'productDetails'  => "Langganan {$plan->name} ({$billingCycle})",
                            'email'           => $tenant->email,
                            'phoneNumber'     => $tenant->phone ?? '',
                            'customerName'    => $tenant->name,
                        ]);
                        $subscription->update(['payment_data' => $midtransRes]);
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
                            'paymentAmount'   => (int) $finalPrice,
                            'productDetails'  => "Langganan {$plan->name} ({$billingCycle})",
                            'email'           => $tenant->email,
                            'phoneNumber'     => $tenant->phone ?? '',
                            'customerName'    => $tenant->name,
                            'paymentMethod'   => $tripayMethod,
                            'callbackUrl'     => url('/api/payment/tripay/callback'),
                            'returnUrl'       => url("/payment/subscription/return?device=" . $request->input('device', 'web')),
                        ]);
                        $subscription->update(['payment_data' => $tripayRes]);
                        $checkoutUrl = $tripayRes['url'] ?? null;
                    } elseif ($gateway === 'duitku') {
                        $duitku = app(\App\Services\DuitkuService::class);
                        
                        // Fetch Duitku credentials configured by Super Admin in System Settings
                        $settings = [
                            'duitku_merchant_code' => \App\Models\SystemSetting::getVal('duitku_merchant_code'),
                            'duitku_api_key'       => \App\Models\SystemSetting::getVal('duitku_api_key'),
                            'duitku_sandbox'       => \App\Models\SystemSetting::getVal('duitku_sandbox'),
                        ];

                        $device = $request->input('device', 'web');

                        $duitkuRes = $duitku->createInvoice([
                            'merchantOrderId' => $merchantRef,
                            'paymentAmount'   => (int) $finalPrice,
                            'productDetails'  => "Langganan {$plan->name} ({$billingCycle})",
                            'email'           => $tenant->email,
                            'phoneNumber'     => $tenant->phone ?? '',
                            'paymentMethod'   => '', // Empty allows choosing any method on hosted POP page
                            'callbackUrl'     => url('/api/payment/duitku/callback'),
                            'returnUrl'       => url("/payment/subscription/return?device={$device}"),
                        ], $settings);

                        $subscription->update(['payment_data' => $duitkuRes]);
                        $checkoutUrl = $duitkuRes['url'] ?? null;
                    } else {
                        // Manual Transfer
                        $checkoutUrl = config('app.frontend_url') . "/payment/manual?ref={$merchantRef}";
                    }

                    // Kirim notifikasi WA link pembayaran ke user/owner
                    if ($checkoutUrl) {
                        $this->sendBillingWhatsApp($tenant->phone, [
                            'owner_name'    => $user->name,
                            'store_name'    => $tenant->name,
                            'plan_name'     => $plan->name,
                            'plan_price'    => $finalPrice,
                            'billing_cycle' => $billingCycle === 'yearly' ? 'Tahunan' : 'Bulanan',
                            'checkout_url'  => $checkoutUrl,
                        ]);
                    }

                } catch (\Exception $payErr) {
                    Log::error('Payment gateway create transaction failed (REG): ' . $payErr->getMessage());
                }

                $appName = SystemSetting::getVal('app_name') ?? env('APP_NAME', 'InKasir');

                return response()->json([
                    'message'          => "Akun berhasil dibuat! Selesaikan pembayaran untuk mengaktifkan paket {$plan->name}.",
                    'requires_payment' => true,
                    'checkout_url'     => $checkoutUrl,
                    'merchant_ref'     => $merchantRef,
                    'plan_name'        => $plan->name,
                    'plan_price'       => $finalPrice,
                    'billing_cycle'    => $billingCycle,
                    'email'            => $user->email,
                    'tenant_name'      => $tenant->name,
                ], 201);

            } else {
                // ── MEMILIKI TRIAL ATAU PAKET GRATIS (TIDAK PERLU BAYAR SEKARANG ATAU KUPON 100%) ───────────
                $endDate = now()->addDays($hasTrial ? $trialDays : 30);

                // Jika hasTrial = true → status tenant = 'trial'
                // Jika hasTrial = false (paket gratis/diskon 100%) → status tenant = 'active'
                $tenantStatus = $hasTrial ? 'trial' : 'active';

                if ($plan) {
                    $tenant->subscriptions()->create([
                        'plan_id'         => $plan->id,
                        'billing_cycle'   => 'monthly',
                        'amount'          => $planPrice,
                        'discount_amount' => $discountAmount > 0 ? $discountAmount : ($hasTrial ? $planPrice : 0),
                        'final_amount'    => $finalPrice,
                        'coupon_code'     => $coupon ? $coupon->code : null,
                        'start_date'      => now(),
                        'end_date'        => $endDate,
                        'status'          => 'active',
                        'payment_status'  => 'paid',
                    ]);

                    if ($coupon) {
                        $coupon->increment('used_count');
                    }
                }

                $tenant->update(['status' => $tenantStatus]);

                DB::commit();

                $appName = SystemSetting::getVal('app_name') ?? env('APP_NAME', 'InKasir');

                $successMsg = $hasTrial
                    ? "Selamat! Toko Anda berhasil didaftarkan di {$appName} dengan masa trial gratis paket {$plan->name} selama {$trialDays} hari."
                    : "Selamat! Toko Anda berhasil didaftarkan di {$appName}. Silakan login dengan email dan password Anda.";

                return response()->json([
                    'message'          => $successMsg,
                    'requires_payment' => false,
                    'tenant_name'      => $tenant->name,
                    'email'            => $user->email,
                    'trial_until'      => $hasTrial ? $endDate->format('d M Y') : null,
                ], 201);
            }

        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('Registration failed: ' . $e->getMessage());
            return response()->json([
                'message' => 'Pendaftaran gagal. Silakan coba kembali.',
                'error'   => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Normalize phone number to international format (62xxx).
     */
    private function normalizePhone(string $phone): string
    {
        $phone = preg_replace('/\D/', '', $phone);
        if (str_starts_with($phone, '0')) {
            $phone = '62' . substr($phone, 1);
        } elseif (!str_starts_with($phone, '62')) {
            $phone = '62' . $phone;
        }
        return $phone;
    }

    private function sendBillingWhatsApp(string $phone, array $data): void
    {
        $normalizedPhone = $this->normalizePhone($phone);
        $appName = \App\Models\SystemSetting::getVal('app_name') ?? env('APP_NAME', 'InKasir');

        if (!empty($data['checkout_url'])) {
            $template = \App\Models\SystemSetting::getVal('wa_template_billing');
            $message = \App\Models\SystemSetting::parseTemplate($template, [
                'app_name' => $appName,
                'owner_name' => $data['owner_name'],
                'store_name' => $data['store_name'],
                'plan_name' => $data['plan_name'],
                'billing_cycle' => $data['billing_cycle'],
                'plan_price' => "Rp " . number_format($data['plan_price'], 0, ',', '.'),
                'checkout_url' => $data['checkout_url'],
            ]);
        } else {
            $template = \App\Models\SystemSetting::getVal('wa_template_billing_fallback');
            $message = \App\Models\SystemSetting::parseTemplate($template, [
                'app_name' => $appName,
                'owner_name' => $data['owner_name'],
                'store_name' => $data['store_name'],
                'plan_name' => $data['plan_name'],
                'billing_cycle' => $data['billing_cycle'],
                'plan_price' => "Rp " . number_format($data['plan_price'], 0, ',', '.'),
            ]);
        }

        try {
            $whatsappService = app(\App\Services\WhatsappService::class);
            $sent = $whatsappService->sendMessage(
                $normalizedPhone,
                $message,
                'text',
                null,
                'superadmin'
            );

            if ($sent) {
                Log::info("Billing WA sent via WhatsappService to {$normalizedPhone}");
            } else {
                Log::warning('WhatsappService billing WA failed.');
            }
        } catch (\Exception $e) {
            Log::error('WhatsappService billing exception: ' . $e->getMessage());
        }
    }

    /**
     * GET /api/public/coupons/check
     * Validasi kupon diskon dan hitung nilai diskon.
     */
    public function checkCoupon(Request $request)
    {
        $request->validate([
            'code'   => 'required|string',
            'amount' => 'required|numeric|min:0',
        ]);

        $coupon = \App\Models\Coupon::where('code', $request->code)
            ->where('is_active', true)
            ->first();

        if (!$coupon) {
            return response()->json([
                'valid'   => false,
                'message' => 'Kupon diskon tidak ditemukan.',
            ], 404);
        }

        $amount = (float) $request->amount;

        if (!$coupon->isValid($amount)) {
            if (now()->lt($coupon->valid_from) || now()->gt($coupon->valid_until)) {
                $msg = 'Masa berlaku kupon diskon ini sudah habis atau belum dimulai.';
            } elseif ($coupon->max_usage && $coupon->used_count >= $coupon->max_usage) {
                $msg = 'Kuota penggunaan kupon diskon ini sudah habis.';
            } elseif ($amount < $coupon->min_purchase) {
                $msg = 'Minimal pembelian untuk menggunakan kupon ini adalah Rp ' . number_format($coupon->min_purchase, 0, ',', '.');
            } else {
                $msg = 'Kupon diskon tidak valid saat ini.';
            }

            return response()->json([
                'valid'   => false,
                'message' => $msg,
            ], 422);
        }

        $discount = $coupon->calculateDiscount($amount);
        $finalAmount = max(0, $amount - $discount);

        return response()->json([
            'valid'        => true,
            'code'         => $coupon->code,
            'name'         => $coupon->name,
            'description'  => $coupon->description,
            'discount'     => $discount,
            'final_amount' => $finalAmount,
            'message'      => "Kupon diskon '{$coupon->name}' berhasil diterapkan!",
        ]);
    }

    /**
     * GET /api/public/check-tenant/{slug}
     */
    public function checkTenant($slug)
    {
        $tenant = Tenant::where('slug', $slug)->first();
        
        return response()->json([
            'exists' => $tenant !== null,
            'name' => $tenant ? $tenant->name : null,
        ]);
    }

    /**
     * POST /api/public/sync-product
     */
    public function syncProduct(Request $request)
    {
        $request->validate([
            'tenant_slug' => 'required|string',
            'name'        => 'required|string|max:200',
            'price'       => 'required|numeric|min:0',
            'sku'         => 'required|string',
            'barcode'     => 'nullable|string',
            'tiktok_product_id' => 'required|string',
            'tiktok_sku_id'     => 'required|string',
            'stock'             => 'nullable|numeric|min:0',
            'description'       => 'nullable|string',
        ]);

        $tenant = Tenant::where('slug', $request->tenant_slug)->first();
        if (!$tenant) {
            return response()->json([
                'success' => false,
                'message' => 'Tenant tidak ditemukan di database InKasir.'
            ], 404);
        }

        $mainBranch = $tenant->branches()->where('is_main', true)->first();
        if (!$mainBranch) {
            $mainBranch = $tenant->branches()->first();
        }
        if (!$mainBranch) {
            return response()->json([
                'success' => false,
                'message' => 'Cabang utama tenant belum dikonfigurasi di InKasir.'
            ], 422);
        }

        // Get default or first category
        $category = Category::where('tenant_id', $tenant->id)->first();
        if (!$category) {
            $category = Category::create([
                'tenant_id' => $tenant->id,
                'name' => 'Marketplace',
                'slug' => 'marketplace',
                'is_active' => true
            ]);
        }

        // Check if SKU already exists
        $existing = Product::where('tenant_id', $tenant->id)
            ->where('sku', $request->sku)
            ->first();

        if ($existing) {
            $existing->update([
                'name' => $request->name,
                'sell_price' => $request->price,
                'tiktok_product_id' => $request->tiktok_product_id,
                'tiktok_sku_id' => $request->tiktok_sku_id,
                'description' => $request->description,
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Produk di InKasir berhasil diperbarui.',
                'product' => $existing
            ]);
        }

        // Create product in InKasir
        $product = Product::create([
            'tenant_id' => $tenant->id,
            'category_id' => $category->id,
            'name' => $request->name,
            'sell_price' => $request->price,
            'base_price' => $request->price,
            'sku' => $request->sku,
            'barcode' => $request->barcode ?? $request->sku,
            'tiktok_product_id' => $request->tiktok_product_id,
            'tiktok_sku_id' => $request->tiktok_sku_id,
            'description' => $request->description,
            'is_active' => true,
            'track_stock' => true,
        ]);

        // Initialize stock at InKasir main branch
        $qty = floatval($request->input('stock', 0));
        Stock::create([
            'product_id' => $product->id,
            'branch_id' => $mainBranch->id,
            'quantity' => $qty,
            'min_stock' => 5
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Produk berhasil disinkronkan ke InKasir.',
            'product' => $product
        ]);
    }

    /**
     * POST /api/public/sync-transaction
     * Sync storefront checkouts to InKasir
     */
    public function syncTransaction(Request $request)
    {
        $request->validate([
            'tenant_slug' => 'required|string',
            'transaction_code' => 'required|string',
            'subtotal' => 'required|numeric',
            'total' => 'required|numeric',
            'status' => 'required|string',
        ]);

        $tenant = Tenant::where('slug', $request->tenant_slug)->first();
        if (!$tenant) {
            return response()->json(['success' => false, 'message' => 'Tenant not found.'], 404);
        }

        $mainBranch = $tenant->branches()->where('is_main', true)->first() ?: $tenant->branches()->first();
        if (!$mainBranch) {
            return response()->json(['success' => false, 'message' => 'Main branch not found.'], 422);
        }

        try {
            DB::beginTransaction();

            // Set prevention flag on service to avoid syncing back
            InMarketplaceSyncService::$preventSync = true;

            // Link member if phone provided
            $memberId = null;
            if ($request->filled('member_phone')) {
                $member = Member::firstOrCreate(
                    ['tenant_id' => $tenant->id, 'phone' => $request->member_phone],
                    [
                        'name' => $request->input('member_name', 'Pelanggan Storefront'),
                        'member_code' => 'MEM-' . strtoupper(\Illuminate\Support\Str::random(8)),
                        'joined_at' => now(),
                        'is_active' => true
                    ]
                );
                $memberId = $member->id;

                // Adjust member spent and points if completed
                if ($request->status === 'completed') {
                    $member->increment('total_spent', floatval($request->total));
                    $member->increment('total_transactions');
                    if ($request->filled('point_earned')) {
                        $member->increment('total_points', intval($request->point_earned));
                    }
                    if ($request->filled('point_redeemed')) {
                        $member->decrement('total_points', intval($request->point_redeemed));
                    }
                }
            }

            $transaction = Transaction::where('tenant_id', $tenant->id)
                ->where('transaction_code', $request->transaction_code)
                ->first();

            $isNew = !$transaction;
            $oldStatus = $transaction ? $transaction->status : null;

            $txData = [
                'tenant_id' => $tenant->id,
                'branch_id' => $mainBranch->id,
                'member_id' => $memberId,
                'transaction_code' => $request->transaction_code,
                'receipt_number' => $request->receipt_number,
                'type' => $request->input('type', 'sale'),
                'subtotal' => $request->subtotal,
                'discount_amount' => $request->input('discount_amount', 0),
                'tax_amount' => $request->input('tax_amount', 0),
                'service_charge' => $request->input('service_charge', 0),
                'total' => $request->total,
                'paid_amount' => $request->status === 'completed' ? $request->total : 0,
                'change_amount' => 0,
                'status' => $request->status,
                'payment_status' => $request->status === 'completed' ? 'paid' : 'unpaid',
                'notes' => $request->notes,
            ];

            if ($isNew) {
                $transaction = Transaction::create($txData);

                // Create items
                $items = $request->input('items', []);
                foreach ($items as $itemData) {
                    // Find product matching barcode/sku
                    $product = null;
                    $variant = null;
                    if (!empty($itemData['sku'])) {
                        $variant = ProductVariant::where('sku', $itemData['sku'])
                            ->whereHas('product', function ($q) use ($tenant) {
                                $q->where('tenant_id', $tenant->id);
                            })->first();
                        if (!$variant) {
                            $product = Product::where('tenant_id', $tenant->id)->where('sku', $itemData['sku'])->first();
                        }
                    }
                    if (!$variant && !$product && !empty($itemData['barcode'])) {
                        $product = Product::where('tenant_id', $tenant->id)->where('barcode', $itemData['barcode'])->first();
                    }

                    $pId = $variant ? $variant->product_id : ($product ? $product->id : null);

                    TransactionItem::create([
                        'transaction_id' => $transaction->id,
                        'product_id' => $pId,
                        'product_name' => $itemData['product_name'],
                        'sku' => $itemData['sku'] ?? null,
                        'barcode' => $itemData['barcode'] ?? null,
                        'quantity' => $itemData['quantity'],
                        'unit_price' => $itemData['unit_price'],
                        'base_price' => $itemData['base_price'] ?? $itemData['unit_price'],
                        'discount_amount' => $itemData['discount_amount'] ?? 0,
                        'subtotal' => $itemData['subtotal'],
                        'tax_rate' => $itemData['tax_rate'] ?? 0,
                        'tax_amount' => $itemData['tax_amount'] ?? 0,
                        'total' => $itemData['total'] ?? $itemData['subtotal'],
                    ]);
                }
            } else {
                $transaction->update($txData);
            }

            // Record payment details
            if ($request->filled('payment') && $request->status === 'completed') {
                $payData = $request->input('payment');
                TransactionPayment::updateOrCreate(
                    ['transaction_id' => $transaction->id],
                    [
                        'method' => $payData['method'] ?? 'online',
                        'amount' => $payData['amount'] ?? $transaction->total,
                        'reference' => $payData['reference'] ?? null,
                        'payment_data' => $payData['payment_data'] ?? null,
                    ]
                );
            }

            // Deduct stock if transitioning to completed
            if ($request->status === 'completed' && ($isNew || $oldStatus !== 'completed')) {
                $transaction->load('items');
                foreach ($transaction->items as $item) {
                    $product = null;
                    $variant = null;
                    if ($item->sku) {
                        $variant = ProductVariant::where('sku', $item->sku)
                            ->whereHas('product', function ($q) use ($tenant) {
                                $q->where('tenant_id', $tenant->id);
                            })->first();
                        if (!$variant) {
                            $product = Product::where('tenant_id', $tenant->id)->where('sku', $item->sku)->first();
                        }
                    }
                    if (!$variant && !$product && $item->barcode) {
                        $product = Product::where('tenant_id', $tenant->id)->where('barcode', $item->barcode)->first();
                    }

                    $pId = $variant ? $variant->product_id : ($product ? $product->id : null);
                    $vId = $variant ? $variant->id : null;

                    if ($pId) {
                        $stock = Stock::where('product_id', $pId)
                            ->where('branch_id', $mainBranch->id)
                            ->where('variant_id', $vId)
                            ->first();
                        if ($stock) {
                            $qtyBefore = (float)$stock->quantity;
                            $qtyAfter = $qtyBefore - (float)$item->quantity;
                            $stock->quantity = $qtyAfter;
                            $stock->save();

                            StockMutation::create([
                                'product_id' => $pId,
                                'branch_id' => $mainBranch->id,
                                'user_id' => null,
                                'type' => 'sale',
                                'quantity' => $item->quantity,
                                'quantity_before' => $qtyBefore,
                                'quantity_after' => $qtyAfter,
                                'base_price' => $item->base_price,
                                'reference_id' => $transaction->id,
                                'reference_type' => Transaction::class,
                                'notes' => 'Sinkronisasi penjualan online storefront: #' . $transaction->transaction_code,
                            ]);
                        }
                    }
                }
            }

            DB::commit();

            // Re-enable sync
            InMarketplaceSyncService::$preventSync = false;

            return response()->json([
                'success' => true,
                'message' => 'Transaksi berhasil disinkronkan ke InKasir.',
                'transaction_id' => $transaction->id
            ]);

        } catch (\Exception $e) {
            DB::rollBack();
            InMarketplaceSyncService::$preventSync = false;
            Log::error('syncTransaction failed in InKasir: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Gagal menyinkronkan transaksi: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * POST /api/public/sync-member
     * Sync storefront member profile to InKasir
     */
    public function syncMember(Request $request)
    {
        $request->validate([
            'tenant_slug' => 'required|string',
            'name' => 'required|string',
            'phone' => 'required|string',
        ]);

        $tenant = Tenant::where('slug', $request->tenant_slug)->first();
        if (!$tenant) {
            return response()->json(['success' => false, 'message' => 'Tenant not found.'], 404);
        }

        try {
            // Set prevention flag
            InMarketplaceSyncService::$preventSync = true;

            $member = Member::updateOrCreate(
                ['tenant_id' => $tenant->id, 'phone' => $request->phone],
                [
                    'name' => $request->name,
                    'email' => $request->email,
                    'member_code' => $request->member_code ?? 'MEM-' . strtoupper(\Illuminate\Support\Str::random(8)),
                    'total_points' => $request->input('total_points', 0),
                    'total_spent' => $request->input('total_spent', 0),
                    'total_transactions' => $request->input('total_transactions', 0),
                    'joined_at' => $request->input('joined_at', now()),
                    'is_active' => true
                ]
            );

            // Re-enable sync
            InMarketplaceSyncService::$preventSync = false;

            return response()->json([
                'success' => true,
                'message' => 'Member berhasil disinkronkan ke InKasir.',
                'member' => $member
            ]);

        } catch (\Exception $e) {
            InMarketplaceSyncService::$preventSync = false;
            Log::error('syncMember failed in InKasir: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Gagal menyinkronkan member: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * GET /api/public/pull-all-products
     * Return all formatted products of a tenant to pull and sync on InMarketplace
     */
    public function pullAllProductsForStorefront(Request $request)
    {
        $request->validate([
            'tenant_slug' => 'required|string',
        ]);

        $tenant = Tenant::where('slug', $request->tenant_slug)->first();
        if (!$tenant) {
            return response()->json([
                'success' => false,
                'message' => 'Tenant tidak ditemukan.'
            ], 404);
        }

        try {
            $products = Product::where('tenant_id', $tenant->id)->with(['category', 'variants'])->get();
            $formatted = [];
            $mainBranchId = $tenant->mainBranch->id ?? null;

            foreach ($products as $product) {
                $variantsData = [];
                foreach ($product->variants as $variant) {
                    $variantsData[] = [
                        'name' => $variant->name,
                        'value' => $variant->value,
                        'sku' => $variant->sku,
                        'barcode' => $variant->barcode,
                        'base_price' => (float)$variant->base_price,
                        'sell_price' => (float)$variant->sell_price,
                        'additional_price' => (float)$variant->additional_price,
                        'track_stock' => (bool)$variant->track_stock,
                        'stock' => $mainBranchId ? (float)$variant->getStockForBranch($mainBranchId) : 0,
                    ];
                }
                $formatted[] = [
                    'name' => $product->name,
                    'sku' => $product->sku,
                    'barcode' => $product->barcode,
                    'description' => $product->description,
                    'image' => $product->image ? asset('storage/' . $product->image) : null,
                    'base_price' => (float)$product->base_price,
                    'sell_price' => (float)$product->sell_price,
                    'tax_type' => $product->tax_type,
                    'tax_rate' => (float)$product->tax_rate,
                    'track_stock' => (bool)$product->track_stock,
                    'is_active' => (bool)$product->is_active,
                    'category_name' => $product->category->name ?? null,
                    'stock' => $mainBranchId ? (float)$product->getStockForBranch($mainBranchId) : 0,
                    'variants' => $variantsData,
                ];
            }

            return response()->json([
                'success' => true,
                'products' => $formatted
            ]);

        } catch (\Exception $e) {
            Log::error('pullAllProductsForStorefront failed: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Gagal mengambil data produk: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * POST /api/public/payment/regenerate
     */
    public function regenerateInvoice(Request $request)
    {
        $request->validate([
            'email' => 'required|email',
            'payment_method' => 'required|string',
        ]);

        $user = \App\Models\User::where('email', $request->email)->first();
        if (!$user || !$user->tenant_id) {
            return response()->json(['message' => 'User tidak ditemukan.'], 404);
        }

        $tenant = $user->tenant;
        $sub = \App\Models\TenantSubscription::where('tenant_id', $tenant->id)
            ->where('status', 'pending')
            ->latest()
            ->first();

        if (!$sub) {
            return response()->json(['message' => 'Tidak ada tagihan tertunda untuk toko Anda.'], 400);
        }

        $plan = $sub->plan;
        $planName = $plan ? $plan->name : 'Premium';
        $finalPrice = (float)$sub->final_amount;
        $billingCycle = $sub->billing_cycle;

        $newPaymentRef = 'REG-' . $tenant->id . '-' . time();
        $gateway = \App\Models\SystemSetting::resolveActiveGateway($request->payment_method);
        $checkoutUrl = null;

        try {
            if ($gateway === 'midtrans') {
                $midtrans = app(\App\Services\MidtransService::class);
                $midtransRes = $midtrans->createInvoice([
                    'merchantOrderId' => $newPaymentRef,
                    'paymentAmount'   => (int)$finalPrice,
                    'productDetails'  => "Langganan {$planName} ({$billingCycle})",
                    'email'           => $tenant->email,
                    'phoneNumber'     => $tenant->phone ?? '',
                    'customerName'    => $tenant->name,
                ]);

                $sub->update([
                    'payment_ref'  => $newPaymentRef,
                    'payment_data' => $midtransRes,
                    'payment_channel' => 'midtrans',
                ]);
                $checkoutUrl = $midtransRes['url'] ?? null;
            } elseif ($gateway === 'tripay') {
                $tripay = app(\App\Services\TripayService::class);
                $tripayMethod = 'QRIS';
                if (str_starts_with($request->payment_method, 'tripay_')) {
                    $tripayMethod = substr($request->payment_method, 7);
                }
                $tripayRes = $tripay->createInvoice([
                    'merchantOrderId' => $newPaymentRef,
                    'paymentAmount'   => (int)$finalPrice,
                    'productDetails'  => "Langganan {$planName} ({$billingCycle})",
                    'email'           => $tenant->email,
                    'phoneNumber'     => $tenant->phone ?? '',
                    'customerName'    => $tenant->name,
                    'paymentMethod'   => $tripayMethod,
                    'callbackUrl'     => url('/api/payment/tripay/callback'),
                    'returnUrl'       => url("/payment/subscription/return?device=web"),
                ]);

                $sub->update([
                    'payment_ref'  => $newPaymentRef,
                    'payment_data' => $tripayRes,
                    'payment_channel' => 'tripay_' . $tripayMethod,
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
                    'paymentAmount'   => (int)$finalPrice,
                    'productDetails'  => "Langganan {$planName} ({$billingCycle})",
                    'email'           => $tenant->email,
                    'phoneNumber'     => $tenant->phone ?? '',
                    'paymentMethod'   => '',
                    'callbackUrl'     => url('/api/payment/duitku/callback'),
                    'returnUrl'       => url("/payment/subscription/return?device=web"),
                ], $settings);

                $sub->update([
                    'payment_ref'  => $newPaymentRef,
                    'payment_data' => $duitkuRes,
                    'payment_channel' => 'duitku',
                ]);
                $checkoutUrl = $duitkuRes['url'] ?? null;
            } else {
                // Manual Payment
                $sub->update([
                    'payment_ref'  => $newPaymentRef,
                    'payment_data' => ['manual' => true],
                    'payment_channel' => 'manual',
                ]);
                $checkoutUrl = config('app.frontend_url') . "/payment/manual?ref={$newPaymentRef}";
            }
        } catch (\Exception $err) {
            \Log::error('Regenerate custom gateway invoice failed: ' . $err->getMessage());
            return response()->json(['message' => 'Gagal membuat invoice: ' . $err->getMessage()], 500);
        }

        return response()->json([
            'checkout_url' => $checkoutUrl,
        ]);
    }
}

