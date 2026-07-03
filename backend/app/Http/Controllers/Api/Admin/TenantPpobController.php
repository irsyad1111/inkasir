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
            'payment_method'  => 'required|string|in:duitku,manual',
            'duitku_channel'  => 'nullable|string|max:10', // e.g. BC, QR, BR, VA
            'device'          => 'nullable|string|in:web,mobile',
        ]);

        $amount  = (float)$data['amount'];
        $method  = $data['payment_method'];
        $channel = $data['duitku_channel'] ?? ''; // Default: empty string (Semua Metode Pembayaran / redirect ke Duitku Invoice)

        // Generate unique reference
        $reference = 'PPOB-TP-' . strtoupper(uniqid());

        if ($method === 'duitku') {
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
        $settings = [
            'duitku_merchant_code' => \App\Models\SystemSetting::getVal('duitku_merchant_code') ?? env('DUITKU_MERCHANT_CODE', ''),
            'duitku_api_key'       => \App\Models\SystemSetting::getVal('duitku_api_key') ?? env('DUITKU_API_KEY', ''),
            'duitku_sandbox'       => \App\Models\SystemSetting::getVal('duitku_sandbox') ?? env('DUITKU_SANDBOX', '1'),
        ];

        if (empty($settings['duitku_merchant_code']) || empty($settings['duitku_api_key'])) {
            // Return static fallback if not configured
            return response()->json([
                'success' => true,
                'data'    => [
                    ['code' => 'BC', 'name' => 'BCA Virtual Account', 'fee' => 0, 'image' => ''],
                    ['code' => 'BR', 'name' => 'BRI Virtual Account', 'fee' => 0, 'image' => ''],
                    ['code' => 'M2', 'name' => 'Mandiri Virtual Account', 'fee' => 0, 'image' => ''],
                    ['code' => 'BT', 'name' => 'Permata Virtual Account', 'fee' => 0, 'image' => ''],
                    ['code' => 'B1', 'name' => 'CIMB Niaga Virtual Account', 'fee' => 0, 'image' => ''],
                    ['code' => 'NQ', 'name' => 'QRIS', 'fee' => 0, 'image' => ''],
                    ['code' => 'IR', 'name' => 'Indomaret', 'fee' => 0, 'image' => ''],
                ],
            ]);
        }

        try {
            $amount = (int)($request->amount ?? 50000);
            $duitku  = app(\App\Services\DuitkuService::class);
            $result  = $duitku->getPaymentMethods($amount, $settings);
            return response()->json($result);
        } catch (\Exception $e) {
            return response()->json([
                'success' => true,
                'data'    => [
                    ['code' => 'BC', 'name' => 'BCA Virtual Account', 'fee' => 0, 'image' => ''],
                    ['code' => 'BR', 'name' => 'BRI Virtual Account', 'fee' => 0, 'image' => ''],
                    ['code' => 'M2', 'name' => 'Mandiri Virtual Account', 'fee' => 0, 'image' => ''],
                    ['code' => 'BT', 'name' => 'Permata Virtual Account', 'fee' => 0, 'image' => ''],
                    ['code' => 'B1', 'name' => 'CIMB Niaga Virtual Account', 'fee' => 0, 'image' => ''],
                    ['code' => 'NQ', 'name' => 'QRIS', 'fee' => 0, 'image' => ''],
                    ['code' => 'IR', 'name' => 'Indomaret', 'fee' => 0, 'image' => ''],
                ],
            ]);
        }
    }
}
