<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\{PpobProduct, PpobCategory, PpobPriceSetting, PpobTransaction, PpobTopup, TenantPpobMutation};
use Illuminate\Http\Request;

class TenantPpobController extends Controller
{
    public function categories(Request $request)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || (!in_array('ppob_view', $user->custom_permissions) && !in_array('pos_access', $user->custom_permissions))) {
                abort(403, 'Anda tidak memiliki akses ke PPOB.');
            }
        }
        return response()->json(PpobCategory::where('is_active', true)->orderBy('sort_order')->get());
    }

    public function products(Request $request)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || (!in_array('ppob_view', $user->custom_permissions) && !in_array('pos_access', $user->custom_permissions))) {
                abort(403, 'Anda tidak memiliki akses ke PPOB.');
            }
        }
        $tenantId = $user->tenant_id;

        $products = PpobProduct::with(['category', 'priceSettings' => function($q) use ($tenantId) {
                $q->where('tenant_id', $tenantId)->orWhereNull('tenant_id');
            }])
            ->where('is_active', true)
            ->when($request->category_id, fn($q) => $q->where('category_id', $request->category_id))
            ->when($request->search, fn($q) => $q->where('name', 'like', "%{$request->search}%"))
            ->paginate($request->per_page ?? 50);

        // Map harga final dan sembunyikan harga modal Digiflazz
        $products->getCollection()->transform(function ($product) use ($tenantId) {
            $adminPrice = $product->getAdminPrice();
            $product->final_price = $product->getPriceForTenant($tenantId);
            
            // Sembunyikan harga asli Digiflazz dari merchant:
            // Tampilkan adminPrice sebagai base_price dan set admin_fee = 0
            $product->base_price = $adminPrice;
            $product->admin_fee = 0.00;
            return $product;
        });

        return response()->json($products);
    }

    public function setPrice(Request $request, PpobProduct $product)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('ppob_transaction', $user->custom_permissions)) {
                abort(403, 'Anda tidak memiliki akses untuk mengatur harga PPOB.');
            }
        }
        $tenantId = $user->tenant_id;
        $data = $request->validate([
            'sell_price' => 'required|numeric|min:0',
            'is_active'  => 'boolean',
        ]);

        $adminPrice = $product->getAdminPrice();
        if ($data['sell_price'] < $adminPrice) {
            return response()->json(['message' => "Harga jual tidak boleh lebih kecil dari modal pembelian Anda (Rp " . number_format($adminPrice, 0, ',', '.') . ")."], 422);
        }

        // Keuntungan merchant adalah harga jual dikurangi harga beli dari admin
        $profit = $data['sell_price'] - $adminPrice;

        $setting = PpobPriceSetting::updateOrCreate(
            ['ppob_product_id' => $product->id, 'tenant_id' => $tenantId],
            ['sell_price' => $data['sell_price'], 'profit' => $profit, 'is_active' => $data['is_active'] ?? true]
        );

        return response()->json(['message' => 'Harga PPOB toko disimpan.', 'setting' => $setting]);
    }

    public function transactions(Request $request)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || (!in_array('ppob_view', $user->custom_permissions) && !in_array('pos_access', $user->custom_permissions))) {
                abort(403, 'Anda tidak memiliki akses ke transaksi PPOB.');
            }
        }
        $tenantId = $user->tenant_id;
        $branchId = $request->user()->branch_id ?? $request->branch_id;

        $transactions = PpobTransaction::with(['ppobProduct', 'branch:id,name', 'user:id,name'])
            ->where('tenant_id', $tenantId)
            ->when($branchId, fn($q) => $q->where('branch_id', $branchId))
            ->when($request->status, fn($q) => $q->where('status', $request->status))
            ->when($request->search, fn($q) => $q->where('customer_no', 'like', "%{$request->search}%")
                ->orWhere('ref_id', 'like', "%{$request->search}%"))
            ->latest()->paginate($request->per_page ?? 20);

        return response()->json($transactions);
    }

    public function getBalance(Request $request)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || (!in_array('ppob_view', $user->custom_permissions) && !in_array('pos_access', $user->custom_permissions))) {
                abort(403, 'Anda tidak memiliki akses ke saldo PPOB.');
            }
        }
        $tenantId = $user->tenant_id;
        if (!$tenantId) {
            $employee = \App\Models\Employee::where('user_id', $request->user()->id)->first();
            $tenantId = $employee?->tenant_id;
        }

        $tenant = \App\Models\Tenant::findOrFail($tenantId);

        return response()->json([
            'ppob_balance' => (float)$tenant->ppob_balance,
        ]);
    }

    public function topupBalance(Request $request)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('ppob_transaction', $user->custom_permissions)) {
                abort(403, 'Anda tidak memiliki akses untuk melakukan top up PPOB.');
            }
        }
        $tenantId = $user->tenant_id;
        if (!$tenantId) {
            $employee = \App\Models\Employee::where('user_id', $request->user()->id)->first();
            $tenantId = $employee?->tenant_id;
        }

        $tenant = \App\Models\Tenant::findOrFail($tenantId);

        $data = $request->validate([
            'amount'          => 'required|numeric|min:10000',
            'payment_method'  => 'required|string|in:duitku,tripay,manual',
            'duitku_channel'  => 'nullable|string|max:30', // e.g. BC, QR, BR, VA or tripay_QRIS
            'device'          => 'nullable|string|in:web,mobile',
        ]);

        $amount  = (float)$data['amount'];
        $method  = $data['payment_method'];
        $channel = $data['duitku_channel'] ?? '';

        // Auto-detect if this is a Tripay channel
        $isTripay = false;
        if (str_starts_with($channel, 'tripay_')) {
            $isTripay = true;
            $method = 'tripay';
            $channel = str_replace('tripay_', '', $channel);
        } elseif ($method === 'tripay') {
            $isTripay = true;
        }

        // Generate unique reference
        $reference = 'PPOB-TP-' . strtoupper(uniqid());

        if ($isTripay) {
            // Load Superadmin Tripay settings
            $settings = [
                'tripay_merchant_code' => \App\Models\SystemSetting::getVal('tripay_merchant_code') ?? env('TRIPAY_MERCHANT_CODE', ''),
                'tripay_api_key'       => \App\Models\SystemSetting::getVal('tripay_api_key') ?? env('TRIPAY_API_KEY', ''),
                'tripay_private_key'   => \App\Models\SystemSetting::getVal('tripay_private_key') ?? env('TRIPAY_PRIVATE_KEY', ''),
                'tripay_sandbox'       => \App\Models\SystemSetting::getVal('tripay_sandbox') ?? env('TRIPAY_SANDBOX', '1'),
            ];

            if (empty($settings['tripay_merchant_code']) || empty($settings['tripay_api_key']) || empty($settings['tripay_private_key'])) {
                return response()->json(['message' => 'Metode pembayaran Tripay belum dikonfigurasi oleh Super Admin.'], 422);
            }

            try {
                $device = $request->input('device', 'web');
                $returnUrl = url("/payment/ppob/return?device={$device}");

                $tripay = app(\App\Services\TripayService::class);
                $tripayResult = $tripay->createInvoice([
                    'merchantOrderId' => $reference,
                    'paymentAmount'   => (int)$amount,
                    'productDetails'  => 'Top Up Saldo PPOB Tenant: ' . $tenant->name,
                    'email'           => $request->user()->email ?: 'owner@pos.local',
                    'phoneNumber'     => $request->user()->phone ?: '08123456789',
                    'customerName'    => $request->user()->name ?: 'Customer POS',
                    'paymentMethod'   => $channel ?: 'QRIS',
                    'callbackUrl'     => url('/api/payment/tripay/callback'),
                    'returnUrl'       => $returnUrl,
                ], $settings);

                $topup = PpobTopup::create([
                    'tenant_id'      => $tenant->id,
                    'amount'         => $amount,
                    'reference'      => $reference,
                    'payment_method' => 'tripay',
                    'status'         => 'pending',
                    'payment_data'   => [
                        'url'        => $tripayResult['url'],
                        'reference'  => $tripayResult['reference'],
                    ],
                ]);

                return response()->json([
                    'message'      => 'Request top up Tripay berhasil dibuat.',
                    'payment_url'  => $tripayResult['url'],
                    'reference'    => $reference,
                    'topup'        => $topup,
                ]);
            } catch (\Exception $e) {
                return response()->json(['message' => 'Gagal membuat link pembayaran Tripay: ' . $e->getMessage()], 422);
            }
        } elseif ($method === 'duitku') {
            // Load Superadmin Duitku settings
            $settings = [
                'duitku_merchant_code' => \App\Models\SystemSetting::getVal('duitku_merchant_code') ?? env('DUITKU_MERCHANT_CODE', ''),
                'duitku_api_key'       => \App\Models\SystemSetting::getVal('duitku_api_key') ?? env('DUITKU_API_KEY', ''),
                'duitku_sandbox'       => \App\Models\SystemSetting::getVal('duitku_sandbox') ?? env('DUITKU_SANDBOX', '1'),
            ];

            if (empty($settings['duitku_merchant_code']) || empty($settings['duitku_api_key'])) {
                return response()->json(['message' => 'Metode pembayaran Duitku belum dikonfigurasi oleh Super Admin.'], 422);
            }

            try {
                $device = $request->input('device', 'web');
                $returnUrl = url("/payment/ppob/return?device={$device}");

                $duitku = app(\App\Services\DuitkuService::class);
                $duitkuResult = $duitku->createInvoice([
                    'merchantOrderId' => $reference,
                    'paymentAmount'   => (int)$amount,
                    'productDetails'  => 'Top Up Saldo PPOB Tenant: ' . $tenant->name,
                    'email'           => $request->user()->email ?: 'owner@pos.local',
                    'phoneNumber'     => $request->user()->phone ?: '08123456789',
                    'paymentMethod'   => $channel, // Required by Duitku v2/inquiry
                    'callbackUrl'     => url('/api/payment/duitku/callback'),
                    'returnUrl'       => $returnUrl,
                ], $settings);

                $topup = PpobTopup::create([
                    'tenant_id'      => $tenant->id,
                    'amount'         => $amount,
                    'reference'      => $reference,
                    'payment_method' => 'duitku',
                    'status'         => 'pending',
                    'payment_data'   => [
                        'url'        => $duitkuResult['url'],
                        'reference'  => $duitkuResult['reference'],
                    ],
                ]);

                return response()->json([
                    'message'      => 'Request top up Duitku berhasil dibuat.',
                    'payment_url'  => $duitkuResult['url'],
                    'reference'    => $reference,
                    'topup'        => $topup,
                ]);
            } catch (\Exception $e) {
                return response()->json(['message' => 'Gagal membuat link pembayaran Duitku: ' . $e->getMessage()], 422);
            }
        } else {
            // Manual Transfer
            $topup = PpobTopup::create([
                'tenant_id'      => $tenant->id,
                'amount'         => $amount,
                'reference'      => $reference,
                'payment_method' => 'manual',
                'status'         => 'pending',
                'payment_data'   => ['note' => 'Manual bank transfer request'],
            ]);

            return response()->json([
                'message'   => 'Permintaan top up manual berhasil dibuat. Silakan hubungi Super Admin untuk konfirmasi pembayaran.',
                'reference' => $reference,
                'topup'     => $topup,
            ]);
        }
    }

    public function getMutations(Request $request)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || (!in_array('ppob_view', $user->custom_permissions) && !in_array('pos_access', $user->custom_permissions))) {
                abort(403, 'Anda tidak memiliki akses ke mutasi PPOB.');
            }
        }
        $tenantId = $user->tenant_id;
        if (!$tenantId) {
            $employee = \App\Models\Employee::where('user_id', $request->user()->id)->first();
            $tenantId = $employee?->tenant_id;
        }

        $mutations = \App\Models\TenantPpobMutation::where('tenant_id', $tenantId)
            ->latest()
            ->paginate($request->per_page ?? 20);

        return response()->json($mutations);
    }

    /**
     * GET /admin/ppob/balance/payment-channels
     * Fetch available Duitku payment channels for the topup picker.
     */
    public function getPaymentChannels(Request $request)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || (!in_array('ppob_view', $user->custom_permissions) && !in_array('pos_access', $user->custom_permissions))) {
                abort(403, 'Anda tidak memiliki akses ke PPOB.');
            }
        }

        $channels = [];

        // 1. Fetch Duitku channels if enabled
        if (\App\Models\SystemSetting::getVal('payment_gateway_duitku_enabled', '1') === '1') {
            $duitkuMerchant = \App\Models\SystemSetting::getVal('duitku_merchant_code') ?? env('DUITKU_MERCHANT_CODE', '');
            $duitkuApiKey = \App\Models\SystemSetting::getVal('duitku_api_key') ?? env('DUITKU_API_KEY', '');
            
            if (!empty($duitkuMerchant) && !empty($duitkuApiKey)) {
                try {
                    $amount = (int)($request->amount ?? 50000);
                    $duitku = app(\App\Services\DuitkuService::class);
                    $duitkuSettings = [
                        'duitku_merchant_code' => $duitkuMerchant,
                        'duitku_api_key'       => $duitkuApiKey,
                        'duitku_sandbox'       => \App\Models\SystemSetting::getVal('duitku_sandbox', '1'),
                    ];
                    $duitkuRes = $duitku->getPaymentMethods($amount, $duitkuSettings);
                    if (isset($duitkuRes['success']) && $duitkuRes['success'] && !empty($duitkuRes['data'])) {
                        foreach ($duitkuRes['data'] as $ch) {
                            $channels[] = [
                                'code'  => $ch['code'], // Keep as-is (e.g. BC, NQ) for compatibility
                                'name'  => 'Duitku - ' . $ch['name'],
                                'fee'   => $ch['fee'] ?? 0,
                                'image' => $ch['image'] ?? '',
                            ];
                        }
                    }
                } catch (\Exception $e) {
                    \Log::error('Duitku PPOB channels fetch failed: ' . $e->getMessage());
                }
            }
        }

        // 2. Fetch Tripay channels if enabled
        if (\App\Models\SystemSetting::getVal('payment_gateway_tripay_enabled', '0') === '1') {
            try {
                $tripay = app(\App\Services\TripayService::class);
                $tripayChannels = $tripay->getPaymentChannels();
                if (!empty($tripayChannels)) {
                     foreach ($tripayChannels as $ch) {
                         if ($ch['active'] ?? false) {
                             $channels[] = [
                                 'code'  => 'tripay_' . $ch['code'], // Prefixed with tripay_
                                 'name'  => 'Tripay - ' . $ch['name'],
                                 'fee'   => $ch['fee'] ?? 0,
                                 'image' => $ch['icon_url'] ?? '',
                             ];
                         }
                     }
                }
            } catch (\Exception $e) {
                \Log::error('Tripay PPOB channels fetch failed: ' . $e->getMessage());
            }
        }

        // Fallback static list if no gateway is active or configured
        if (empty($channels)) {
            return response()->json([
                'success' => true,
                'data'    => [
                    ['code' => 'BC', 'name' => 'Duitku - BCA Virtual Account', 'fee' => 0, 'image' => ''],
                    ['code' => 'BR', 'name' => 'Duitku - BRI Virtual Account', 'fee' => 0, 'image' => ''],
                    ['code' => 'M2', 'name' => 'Duitku - Mandiri Virtual Account', 'fee' => 0, 'image' => ''],
                    ['code' => 'BT', 'name' => 'Duitku - Permata Virtual Account', 'fee' => 0, 'image' => ''],
                    ['code' => 'B1', 'name' => 'Duitku - CIMB Niaga Virtual Account', 'fee' => 0, 'image' => ''],
                    ['code' => 'NQ', 'name' => 'Duitku - QRIS', 'fee' => 0, 'image' => ''],
                    ['code' => 'IR', 'name' => 'Duitku - Indomaret', 'fee' => 0, 'image' => ''],
                ],
            ]);
        }

        return response()->json([
            'success' => true,
            'data'    => $channels
        ]);
    }
}
