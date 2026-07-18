<?php

namespace App\Http\Controllers\Api\Pos;

use App\Http\Controllers\Controller;
use App\Models\{CashRegister, Transaction, Product, Stock, Tenant, TransactionPayment};
use App\Services\PosService;
use App\Services\DuitkuService;
use Illuminate\Http\Request;

class PosTransactionController extends Controller
{
    protected PosService $posService;
    protected DuitkuService $duitku;

    public function __construct(PosService $posService, DuitkuService $duitku)
    {
        $this->posService = $posService;
        $this->duitku     = $duitku;
    }

    /**
     * Resolve branch_id: pakai dari request jika user tidak punya branch_id sendiri
     */
    private function resolveBranchId(Request $request): ?int
    {
        $user = $request->user();
        $branchId = $user->branch_id;
        if (!$branchId) {
            $employee = \App\Models\Employee::where('user_id', $user->id)->first();
            $branchId = $employee?->branch_id;
        }
        return $branchId ?? ($request->branch_id ? (int)$request->branch_id : null);
    }

    /**
     * Resolve tenant_id: pakai dari employee profile jika user tidak punya tenant_id sendiri
     */
    private function resolveTenantId(Request $request): ?int
    {
        $user = $request->user();
        $tenantId = $user->tenant_id;
        if (!$tenantId) {
            $employee = \App\Models\Employee::where('user_id', $user->id)->first();
            $tenantId = $employee?->tenant_id;
        }
        return $tenantId ? (int)$tenantId : null;
    }

    public function registerStatus(Request $request)
    {
        $branchId = $this->resolveBranchId($request);

        if (!$branchId) {
            return response()->json(['register' => null, 'branch_required' => true]);
        }

        $register = CashRegister::with('branch:id,name')
            ->where('branch_id', $branchId)
            ->where('status', 'open')
            ->first();

        return response()->json(['register' => $register]);
    }

    public function openRegister(Request $request)
    {
        $data = $request->validate([
            'opening_cash' => 'required|numeric|min:0',
            'branch_id'    => 'nullable|exists:branches,id',
        ]);

        $branchId = $request->user()->branch_id ?? ($data['branch_id'] ?? null);

        if (!$branchId) {
            return response()->json(['message' => 'Branch / outlet wajib dipilih untuk membuka kasir.'], 422);
        }

        $userId = $request->user()->id;

        $active = CashRegister::where('branch_id', $branchId)
            ->where('status', 'open')->first();

        if ($active) {
            return response()->json(['message' => 'Kasir sudah dibuka.', 'register' => $active]);
        }

        $register = CashRegister::create([
            'branch_id'    => $branchId,
            'user_id'      => $userId,
            'opening_cash' => $data['opening_cash'],
            'status'       => 'open',
            'opened_at'    => now(),
        ]);

        return response()->json(['message' => 'Kasir berhasil dibuka.', 'register' => $register->load('branch:id,name')]);
    }

    public function closeRegister(Request $request)
    {
        $data = $request->validate([
            'actual_cash'   => 'required|numeric|min:0',
            'closing_notes' => 'nullable|string',
            'branch_id'     => 'nullable|exists:branches,id',
        ]);

        $branchId = $this->resolveBranchId($request);
        $register = CashRegister::where('branch_id', $branchId)->where('status', 'open')->first();

        if (!$register) {
            return response()->json(['message' => 'Tidak ada kasir yang terbuka.'], 404);
        }

        $expectedCash = $register->opening_cash + $register->total_cash_in - $register->total_cash_out;
        $difference   = $data['actual_cash'] - $expectedCash;

        $register->update([
            'closing_cash'  => $expectedCash,
            'actual_cash'   => $data['actual_cash'],
            'difference'    => $difference,
            'status'        => 'closed',
            'closed_at'     => now(),
            'closing_notes' => $data['closing_notes'],
        ]);

        return response()->json(['message' => 'Kasir berhasil ditutup.', 'register' => $register]);
    }

    public function checkout(Request $request)
    {
        $branchId = $this->resolveBranchId($request);
        $tenantId = $this->resolveTenantId($request);

        // Cek kasir open
        $register = CashRegister::where('branch_id', $branchId)->where('status', 'open')->first();
        if (!$register) {
            return response()->json(['message' => 'Silakan buka kasir terlebih dahulu.'], 400);
        }

        $data = $request->validate([
            'items'                   => 'required|array|min:1',
            'items.*.product_id'      => 'nullable|exists:products,id',
            'items.*.variant_id'      => 'nullable|exists:product_variants,id',
            'items.*.product_name'    => 'nullable|string|max:255',
            'items.*.base_price'      => 'nullable|numeric|min:0',
            'items.*.quantity'        => 'required|numeric|min:0.01',
            'items.*.unit_price'      => 'required|numeric|min:0',
            'items.*.discount_amount' => 'nullable|numeric|min:0',
            'member_id'               => 'nullable|exists:members,id',
            'discount_amount'         => 'nullable|numeric|min:0',
            'discount_type'           => 'nullable|string',
            'discount_ref'            => 'nullable|string',
            'tax_amount'              => 'nullable|numeric|min:0',
            'service_charge'          => 'nullable|numeric|min:0',
            'payments'                => 'required|array|min:1',
            'payments.*.method'       => 'required|string',
            'payments.*.amount'       => 'required|numeric|min:0',
            'paid_amount'             => 'nullable|numeric|min:0',
            'point_value'             => 'nullable|numeric|min:0',
            'notes'                   => 'nullable|string',
            'local_id'                => 'nullable|string|max:255',
            'device_id'               => 'nullable|string|max:255',
            'receipt_number'          => 'nullable|string|max:255',
            // FnB fields
            'order_type'              => 'nullable|in:dine_in,takeaway',
            'table_number'            => 'nullable|string|max:50',
            'table_order_id'          => 'nullable|integer',
        ]);

        $tenant = Tenant::find($tenantId);
        $isFnb = ($tenant && isset($tenant->settings['business_type']) && $tenant->settings['business_type'] === 'fnb');

        // ── Hitung nomor antrian F&B ───────────────────────────────
        // Jika ada order_type atau jenis usaha tenant F&B, hitung queue_number secara server-side
        // agar tidak tabrakan antar-kasir di cabang yang sama.
        // Reset otomatis setiap hari (per tanggal, per cabang).
        if (!empty($data['order_type']) || $isFnb) {
            $lastQueue = Transaction::whereDate('created_at', today())
                ->where('branch_id', $branchId)
                ->whereNotNull('queue_number')
                ->max('queue_number') ?? 0;
            $data['queue_number'] = $lastQueue + 1;
            if (empty($data['order_type'])) {
                $data['order_type'] = 'dine_in';
            }
        }

        // Cek lisensi Kasbon jika metode pembayaran adalah kasbon
        $hasKasbonPayment = collect($data['payments'])->contains('method', 'kasbon');
        if ($hasKasbonPayment) {
            if (!$tenant) {
                return response()->json(['message' => 'Tenant tidak ditemukan.'], 404);
            }
            $activeSub = $tenant->activeSubscription()->with('plan')->first();
            $featuresKasbon = $activeSub && $activeSub->plan ? (bool)$activeSub->plan->has_kasbon : false;
            if (!$featuresKasbon) {
                return response()->json(['message' => 'Paket lisensi Anda tidak mendukung fitur Kasbon.'], 403);
            }
            if (empty($data['member_id'])) {
                return response()->json(['message' => 'Metode pembayaran Kasbon hanya dapat digunakan jika member terpilih.'], 422);
            }
        }

        try {
            // ─── Duitku / QRIS Terpusat: buat link pembayaran online ───
            $isSharedQris = (($data['payments'][0]['method'] ?? '') === 'qris_shared');

            if (in_array($data['payments'][0]['method'] ?? '', ['duitku', 'qris_duitku', 'ipaymu', 'qris_ipaymu']) || $isSharedQris) {
                if (!$tenant) {
                    return response()->json(['message' => 'Tenant tidak ditemukan.'], 404);
                }

                if ($isSharedQris) {
                    // Check plan has_shared_qris
                    $activeSub = $tenant->activeSubscription()->with('plan')->first();
                    $featuresSharedQris = $activeSub && $activeSub->plan ? (bool)$activeSub->plan->has_shared_qris : false;
                    if (!$featuresSharedQris) {
                        return response()->json(['message' => 'Paket lisensi Anda tidak mendukung fitur QRIS Terpusat.'], 403);
                    }
                    if ($tenant->qris_status !== 'approved') {
                        return response()->json(['message' => 'Aktivasi QRIS Terpusat belum disetujui oleh Super Admin.'], 403);
                    }
                    if (empty($tenant->xendit_sub_account_id)) {
                        return response()->json(['message' => 'Akun QRIS Terpusat Xendit Anda belum terdaftar. Silakan hubungi admin.'], 422);
                    }

                    // Use Xendit for shared QRIS
                    $gateway = 'xendit';
                } else {
                    $settings = $tenant->settings ?? [];
                    // Validasi setting Duitku milik Tenant
                    $creds = $this->duitku->getCredentials($settings);
                    if (empty($creds['merchant_code']) || empty($creds['api_key'])) {
                        return response()->json(['message' => 'Metode pembayaran Duitku belum dikonfigurasi di Pengaturan Toko.'], 422);
                    }
                    $gateway = 'duitku';
                }

                // STEP 1: Panggil gateway untuk mendapatkan payment link / QRIS
                $tempCode = 'TMP-' . uniqid();
                $buyerName  = 'Pelanggan';
                $buyerEmail = 'customer@pos.local';
                $buyerPhone = '08000000000';

                if (!empty($data['member_id'])) {
                    $member = \App\Models\Member::find($data['member_id']);
                    if ($member) {
                        $buyerName  = $member->name ?? $buyerName;
                        $buyerEmail = $member->email ?? $buyerEmail;
                        $buyerPhone = $member->phone ?? $buyerPhone;
                    }
                }

                $grandTotal = collect($data['items'])->sum(fn($i) => $i['unit_price'] * $i['quantity']);
                $grandTotal -= (float) ($data['discount_amount'] ?? 0);
                $grandTotal += (float) ($data['tax_amount'] ?? 0);
                $grandTotal += (float) ($data['service_charge'] ?? 0);

                $appUrl = rtrim(config('app.url', 'http://localhost'), '/');

                $checkoutUrl = null;
                $reference = null;
                $qrString = null;
                $rawResult = null;

                if ($gateway === 'xendit') {
                    $platformFeePercent = (float) \App\Models\SystemSetting::getVal('xendit_platform_fee_percent', '2');
                    $adminFee = (int) round(($grandTotal * $platformFeePercent) / 100);
                    $paymentAmount = (int) ($grandTotal + $adminFee);

                    $xendit = app(\App\Services\XenditPlatformService::class);
                    $xenditRes = $xendit->createDynamicQr(
                        $tempCode,
                        $paymentAmount,
                        $tenant
                    );

                    if (!$xenditRes || empty($xenditRes['qr_string'])) {
                        return response()->json(['message' => 'Gagal membuat QRIS Xendit. Silakan coba kembali beberapa saat lagi.'], 502);
                    }

                    $checkoutUrl = null;
                    $reference = $xenditRes['id']; // Xendit QR Code ID
                    $qrString = $xenditRes['qr_string'];
                    $rawResult = $xenditRes;
                } elseif ($gateway === 'midtrans') {
                    $midtrans = app(\App\Services\MidtransService::class);
                    $midtransRes = $midtrans->createInvoice([
                        'merchantOrderId' => $tempCode,
                        'paymentAmount'   => (int) round($grandTotal),
                        'productDetails'  => 'Transaksi POS - Toko: ' . $tenant->name,
                        'email'           => $buyerEmail,
                        'phoneNumber'     => $buyerPhone,
                        'customerName'    => $buyerName,
                    ]);
                    $checkoutUrl = $midtransRes['url'] ?? null;
                    $reference = $midtransRes['token'] ?? null;
                    $rawResult = $midtransRes;
                } elseif ($gateway === 'tripay') {
                    $tripay = app(\App\Services\TripayService::class);
                    $tripayRes = $tripay->createInvoice([
                        'merchantOrderId' => $tempCode,
                        'paymentAmount'   => (int) round($grandTotal),
                        'productDetails'  => 'Transaksi POS - Toko: ' . $tenant->name,
                        'email'           => $buyerEmail,
                        'phoneNumber'     => $buyerPhone,
                        'customerName'    => $buyerName,
                        'paymentMethod'   => 'QRIS', // QRIS channel
                        'callbackUrl'     => url('/api/payment/tripay/callback'),
                        'returnUrl'       => $appUrl . '/pos/payment-return',
                    ]);
                    $checkoutUrl = $tripayRes['url'] ?? null;
                    $reference = $tripayRes['reference'] ?? null;
                    $rawResult = $tripayRes['raw_result'] ?? null;
                    $qrString = $rawResult['qr_url'] ?? $rawResult['qr_data'] ?? null;
                } else {
                    // Duitku
                    if ($isSharedQris) {
                        $duitkuSettings = [
                            'duitku_merchant_code' => \App\Models\SystemSetting::getVal('duitku_merchant_code'),
                            'duitku_api_key'       => \App\Models\SystemSetting::getVal('duitku_api_key'),
                            'duitku_sandbox'       => \App\Models\SystemSetting::getVal('duitku_sandbox'),
                        ];
                    } else {
                        $duitkuSettings = $settings;
                    }

                    $duitkuPayload = [
                        'merchantOrderId' => $tempCode,
                        'paymentAmount'   => (int) round($grandTotal),
                        'productDetails'  => 'Transaksi POS - Toko: ' . $tenant->name,
                        'email'           => $buyerEmail,
                        'phoneNumber'     => $buyerPhone,
                        'paymentMethod'   => $isSharedQris ? 'SP' : '', // SP is QRIS
                        'callbackUrl'     => $appUrl . '/api/payment/duitku/callback',
                        'returnUrl'       => $appUrl . '/pos/payment-return',
                    ];

                    $selectedMethod = $data['payments'][0]['method'] ?? '';
                    if (in_array($selectedMethod, ['qris_duitku', 'qris_ipaymu'])) {
                        $duitkuPayload['paymentMethod'] = 'SP'; // SP is QRIS
                    }

                    $duitkuResult = $this->duitku->createInvoice($duitkuPayload, $duitkuSettings);
                    $checkoutUrl = $duitkuResult['url'] ?? null;
                    $reference = $duitkuResult['reference'] ?? null;
                    $rawResult = $duitkuResult['raw_result'] ?? null;
                    $qrString = $rawResult['qrString']
                        ?? $rawResult['qrstring']
                        ?? $rawResult['qrCode']
                        ?? $rawResult['qrcode']
                        ?? null;
                }

                if (empty($checkoutUrl) && empty($qrString)) {
                    return response()->json(['message' => 'Gagal mendapatkan link/data pembayaran QRIS.'], 422);
                }

                // Calculate payment gateway admin fee if applicable
                $adminFee = 0;
                if ($gateway === 'tripay' && $rawResult) {
                    $adminFee = (int)($rawResult['fee_customer'] ?? $rawResult['total_fee'] ?? 0);
                } elseif ($gateway === 'xendit') {
                    $platformFeePercent = (float) \App\Models\SystemSetting::getVal('xendit_platform_fee_percent', '2');
                    $adminFee = (int) round(($grandTotal * $platformFeePercent) / 100);
                }
                $paymentAmount = (int)($grandTotal + $adminFee);

                // STEP 2: Buat transaksi di DB dengan status 'pending'
                $data['status'] = 'pending';
                $transaction = $this->posService->processTransaction($data, $request->user()->id, $branchId, $tenantId);

                if (!empty($request->table_order_id)) {
                    $oldTx = \App\Models\Transaction::where('tenant_id', $tenantId)->where('status', 'pending')->find($request->table_order_id);
                    if ($oldTx) {
                        $oldTx->items()->delete();
                        $oldTx->payments()->delete();
                        $oldTx->delete();
                    }
                }

                if (!empty($request->table_number)) {
                    \App\Models\RestaurantTable::where('tenant_id', $tenantId)
                        ->where('name', $request->table_number)
                        ->update(['status' => 'occupied']);
                }

                // Update referenceId dengan transaction_code yang sebenarnya
                $paymentRecord = $transaction->payments()->first();
                if ($paymentRecord) {
                    $paymentRecord->update([
                        'payment_data' => [
                            'url'            => $checkoutUrl,
                            'reference'      => $reference,
                            'temp_ref'       => $tempCode,
                            'qr_string'      => $qrString,
                            'raw_result'     => $rawResult,
                            'is_shared'      => $isSharedQris,
                            'gateway'        => $gateway,
                            'admin_fee'      => $adminFee,
                            'payment_amount' => $paymentAmount,
                            // compatibility keys
                            'ipaymu_id'      => $reference,
                            'session_id'     => $reference,
                        ],
                    ]);
                }

                return response()->json([
                    'message'        => 'Lanjutkan pembayaran QRIS.',
                    'transaction'    => $transaction,
                    'payment_url'    => $checkoutUrl,
                    'reference'      => $reference,
                    'qr_string'      => $qrString,
                    'payment_amount' => $paymentAmount,
                    'admin_fee'      => $adminFee,
                    // compatibility keys
                    'ipaymu_url'     => $checkoutUrl,
                    'ipaymu_id'      => $reference,
                    'session_id'      => $reference,
                    'is_ipaymu'      => true,
                ], 201);
            }

            // ─── Metode pembayaran biasa ───
            $transaction = $this->posService->processTransaction($data, $request->user()->id, $branchId, $tenantId);

            if (!empty($request->table_order_id)) {
                $oldTx = \App\Models\Transaction::where('tenant_id', $tenantId)->where('status', 'pending')->find($request->table_order_id);
                if ($oldTx) {
                    $oldTx->items()->delete();
                    $oldTx->payments()->delete();
                    $oldTx->delete();
                }
            }

            if (!empty($request->table_number)) {
                \App\Models\RestaurantTable::where('tenant_id', $tenantId)
                    ->where('name', $request->table_number)
                    ->update(['status' => 'occupied']);
            }

            return response()->json(['message' => 'Transaksi berhasil.', 'transaction' => $transaction], 201);
        } catch (\Exception $e) {
            return response()->json(['message' => 'Gagal: ' . $e->getMessage()], 422);
        }
    }

    public function checkoutPpob(Request $request)
    {
        $branchId = $this->resolveBranchId($request);
        $tenantId = $this->resolveTenantId($request);

        // Cek kasir open
        $register = CashRegister::where('branch_id', $branchId)->where('status', 'open')->first();
        if (!$register) {
            return response()->json(['message' => 'Silakan buka kasir terlebih dahulu.'], 400);
        }

        $data = $request->validate([
            'ppob_product_id' => 'required|exists:ppob_products,id',
            'customer_no'     => 'required|string',
            'payment_method'  => 'required|string',
            'notes'           => 'nullable|string',
        ]);

        try {
            $result = $this->posService->checkoutPpob($data, $request->user()->id, $branchId, $tenantId);
            
            // Wait/poll for the callback to complete (up to 15 seconds)
            $refId = $result['ppob_transaction']->ref_id;
            $timeout = 15; // seconds
            $start = time();
            $lastCheckTime = time();
            $digiflazz = app(\App\Services\DigiflazzService::class);
            
            while (time() - $start < $timeout) {
                // Refresh transaction status from the DB
                $ppobTrx = \App\Models\PpobTransaction::where('ref_id', $refId)->first();
                if ($ppobTrx && in_array($ppobTrx->status, ['success', 'failed'])) {
                    $result['ppob_transaction'] = $ppobTrx;
                    break;
                }

                // If 3 seconds have passed since last API status check, query Digiflazz directly (handles sandbox & callback delays)
                if (time() - $lastCheckTime >= 3) {
                    $lastCheckTime = time();
                    try {
                        $checkRes = $digiflazz->checkTransaction($refId);
                        if (isset($checkRes['data'])) {
                            $digiflazz->handleCallback($checkRes);
                        }
                    } catch (\Exception $ex) {
                        \Illuminate\Support\Facades\Log::error("Digiflazz direct status poll error: " . $ex->getMessage());
                    }
                }

                usleep(500000); // sleep 0.5 seconds
            }

            // If it failed, throw exception to return 422 error
            if ($result['ppob_transaction']->status === 'failed') {
                throw new \Exception($result['ppob_transaction']->message ?: 'Transaksi PPOB gagal dari Digiflazz.');
            }

            $tenant = Tenant::findOrFail($tenantId);
            return response()->json([
                'message'          => 'Transaksi PPOB Berhasil.',
                'transaction'      => $result['transaction'],
                'ppob_transaction' => $result['ppob_transaction'],
                'ppob_balance'     => (float)$tenant->ppob_balance,
            ], 201);
        } catch (\Exception $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function checkGameId(Request $request)
    {
        $data = $request->validate([
            'game_code' => 'required|string', // e.g. "MOBILE LEGENDS" or slug
            'user_id'   => 'required|string',
            'zone_id'   => 'nullable|string',
        ]);

        $gameCode = strtolower($data['game_code']);
        $userId   = $data['user_id'];
        $zoneId   = $data['zone_id'] ?? null;

        // Map game brand names to RapidAPI slugs
        $slugMap = [
            'mobile legends' => 'mobile-legends',
            'mobile legend'  => 'mobile-legends',
            'ml'             => 'mobile-legends',
            'mlbb'           => 'mobile-legends',
            'free fire'      => 'free-fire',
            'ff'             => 'free-fire',
            'pubg'           => 'pubgm-global',
            'pubg mobile'    => 'pubgm-global',
            'pubgm'          => 'pubgm-global',
            'codm'           => 'cod-mobile',
            'call of duty'   => 'cod-mobile',
            'genshin'        => 'genshin',
            'genshin impact' => 'genshin',
            'valorant'       => 'valorant',
            'arena of valor' => 'arena-of-valor',
            'aov'            => 'arena-of-valor',
            'point blank'    => 'point-blank',
            'clash of clans' => 'coc',
            'coc'            => 'coc',
            'clash royale'   => 'clash-royale',
            'brawl stars'    => 'brawl-stars',
        ];

        $slug = $slugMap[$gameCode] ?? \Illuminate\Support\Str::slug($gameCode);

        // Retrieve settings
        $apiKey = \App\Models\SystemSetting::getVal('rapidapi_key');
        if (empty($apiKey)) {
            $apiKey = env('RAPIDAPI_KEY', '');
        }

        $apiHost = \App\Models\SystemSetting::getVal('rapidapi_host');
        if (empty($apiHost)) {
            $apiHost = env('RAPIDAPI_HOST', 'check-id-game1.p.rapidapi.com');
        }

        // Failsafe auto-correct typo: "heck-id-game1" -> "check-id-game1"
        if (str_starts_with($apiHost, 'heck-id-game1')) {
            $apiHost = 'c' . $apiHost;
        }

        if (empty($apiKey)) {
            return response()->json([
                'success' => false,
                'message' => 'RapidAPI Key belum dikonfigurasi di pengaturan Super Admin.'
            ], 422);
        }

        try {
            $queryParams = ['id' => $userId];
            if ($zoneId) {
                $queryParams['zone'] = $zoneId;
            }

            $url = "https://{$apiHost}/api/game/{$slug}";

            \Log::info("Calling RapidAPI Check Game ID", [
                'url'    => $url,
                'params' => $queryParams
            ]);

            $response = \Illuminate\Support\Facades\Http::withHeaders([
                'x-rapidapi-key'  => $apiKey,
                'x-rapidapi-host' => $apiHost,
            ])->get($url, $queryParams);

            if (!$response->successful()) {
                $body = $response->json();
                $errorMsg = $body['message'] ?? 'Gagal menghubungi server validator Game ID.';
                return response()->json([
                    'success' => false,
                    'message' => $errorMsg
                ], 422);
            }

            $resData = $response->json();

            // Typically check-id-game API returns:
            // { "status": 200, "nickname": "nickname_here" } or similar
            $status = $resData['status'] ?? 200;
            if ($status != 200) {
                return response()->json([
                    'success' => false,
                    'message' => $resData['message'] ?? 'ID Game tidak ditemukan atau tidak valid.'
                ], 400);
            }

            // Nickname extraction
            $nickname = $resData['nickname'] ?? $resData['username'] ?? ($resData['data']['nickname'] ?? ($resData['data']['username'] ?? null));

            if (!$nickname) {
                // If api succeeded but nickname isn't found, try to check if the response structure is a plain string or contains another key
                if (isset($resData['data']['name'])) {
                    $nickname = $resData['data']['name'];
                } else {
                    return response()->json([
                        'success' => false,
                        'message' => 'Nickname tidak ditemukan, pastikan ID Game & Server Anda benar.'
                    ], 400);
                }
            }

            return response()->json([
                'success'  => true,
                'nickname' => $nickname,
                'raw'      => $resData
            ]);

        } catch (\Exception $e) {
            \Log::error("RapidAPI Game ID Verification Error: " . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Validator Error: ' . $e->getMessage()
            ], 500);
        }
    }

    public function syncOffline(Request $request)
    {
        $data = $request->validate([
            'transactions' => 'required|array',
        ]);

        $branchId = $this->resolveBranchId($request);
        $tenantId = $this->resolveTenantId($request);
        $results  = [];

        foreach ($data['transactions'] as $trx) {
            $results[] = $this->posService->syncOfflineTransaction($trx, $branchId, $tenantId);
        }

        return response()->json(['message' => 'Sinkronisasi selesai.', 'results' => $results]);
    }

    /**
     * GET /pos/orders
     * Daftar transaksi hari ini untuk kasir saat ini.
     */
    public function orders(Request $request)
    {
        $tenantId = $this->resolveTenantId($request);
        $branchId = $this->resolveBranchId($request);

        $query = Transaction::with(['cashier:id,name', 'member:id,name', 'payments', 'items'])
            ->where('tenant_id', $tenantId)
            ->whereDate('created_at', now()->toDateString())
            ->orderBy('created_at', 'desc');

        if ($branchId) {
            $query->where('branch_id', $branchId);
        }

        // Optional: filter by search
        if ($search = $request->input('search')) {
            $query->where('transaction_code', 'like', "%{$search}%");
        }

        $transactions = $query->limit(100)->get();

        return response()->json($transactions);
    }

    /**
     * GET /pos/ipaymu/check-status/{id}
     * Cek status transaksi Duitku berdasarkan order_id yang tersimpan.
     * Jika lunas, update transaksi ke 'completed'.
     */
    public function checkIpaymuStatus(Request $request, $transactionId)
    {
        $tenantId = $this->resolveTenantId($request);
        $tenant   = Tenant::find($tenantId);
        if (!$tenant) {
            return response()->json(['status' => 'unknown', 'message' => 'Tenant tidak ditemukan.'], 404);
        }

        // Cari transaksi lokal berdasarkan ID
        $transaction = Transaction::where('id', $transactionId)
            ->where('tenant_id', $tenantId)
            ->first();

        if (!$transaction) {
            return response()->json(['status' => 'unknown', 'message' => 'Transaksi tidak ditemukan.'], 404);
        }

        if ($transaction->status === 'completed') {
            return response()->json(['status' => 'paid', 'transaction' => $transaction->load(['items', 'payments', 'member', 'cashier'])]);
        }

        // Ambil temp_ref dari payment_data
        $payment = $transaction->payments()->first();
        $payData = $payment ? $payment->payment_data : [];
        if (is_string($payData)) {
            $payData = json_decode($payData, true) ?? [];
        }
        $orderId = $payData['temp_ref'] ?? $transaction->transaction_code;

        if (!$orderId) {
            return response()->json(['status' => 'unknown', 'message' => 'Data order Duitku tidak ditemukan.']);
        }

        $isShared = $payData['is_shared'] ?? false;

        if ($isShared) {
            try {
                $gateway = $payData['gateway'] ?? 'xendit';
                
                if ($gateway === 'xendit') {
                    $xenditService = app(\App\Services\XenditPlatformService::class);
                    $reference = $payData['reference'] ?? $payment?->reference;
                    
                    $payments = $xenditService->getQrCodePayments($reference, $tenant->xendit_sub_account_id);
                    $isPaid = false;
                    $paymentId = null;
                    if ($payments && is_array($payments)) {
                        $items = $payments['data'] ?? $payments;
                        if (is_array($items)) {
                            foreach ($items as $p) {
                                $pStatus = $p['status'] ?? '';
                                if ($pStatus === 'SUCCEEDED' || $pStatus === 'COMPLETED') {
                                    $isPaid = true;
                                    $paymentId = $p['id'] ?? null;
                                    break;
                                }
                            }
                        }
                    }
                    
                    if ($isPaid) {
                        $transaction->update(['status' => 'completed']);
                        $tenant->increment('qris_balance', (float) $transaction->total);
                        $this->posService->postCompletedPayment($transaction);

                        if ($payment) {
                            $payData = $payment->payment_data ?? [];
                            $adminFee = (float) ($payData['admin_fee'] ?? 0);
                            
                            if (empty($payData['fee_transferred']) && $adminFee > 0) {
                                $xenditService->transferFee(
                                    'FEE-' . $transaction->transaction_code,
                                    $adminFee,
                                    $tenant->xendit_sub_account_id
                                );
                                $payData['fee_transferred'] = true;
                            }
                            
                            $payData['real_reference'] = $paymentId;
                            $payment->update([
                                'reference' => $reference,
                                'payment_data' => $payData
                            ]);
                        }

                        return response()->json([
                            'status'      => 'paid',
                            'transaction' => $transaction->fresh()->load(['items', 'payments', 'member', 'cashier']),
                        ]);
                    }
                    
                    $qrDetail = $xenditService->getQrCodeDetail($reference, $tenant->xendit_sub_account_id);
                    $status = $qrDetail['status'] ?? null;
                    
                    return response()->json([
                        'status'  => ($status === 'INACTIVE' ? 'failed' : 'pending'),
                        'message' => 'Transaksi belum dibayar.',
                    ]);
                }
                
                $activeGateway = \App\Models\SystemSetting::resolveActiveGateway();
                if ($activeGateway === 'tripay') {
                    $tripayService = app(\App\Services\TripayService::class);
                    $reference = $payment?->payment_data['reference'];
                    $result = $tripayService->getInvoiceDetail($reference);
                    $status = $result['status'] ?? null;
                    if ($status === 'PAID') {
                        $transaction->update(['status' => 'completed']);
                        $tenant->increment('qris_balance', (float) $transaction->total);
                        $this->posService->postCompletedPayment($transaction);

                        // Save real reference from Tripay
                        if ($payment) {
                            $payData = $payment->payment_data ?? [];
                            $payData['real_reference'] = $reference;
                            $payment->update([
                                'reference' => $reference,
                                'payment_data' => $payData
                            ]);
                        }

                        return response()->json([
                            'status'      => 'paid',
                            'transaction' => $transaction->fresh()->load(['items', 'payments', 'member', 'cashier']),
                        ]);
                    }
                    return response()->json([
                        'status'  => ($status === 'UNPAID' ? 'pending' : 'failed'),
                        'message' => 'Transaksi belum dibayar.',
                    ]);
                } else {
                    $sysDuitku = app(\App\Services\DuitkuService::class);
                    $merchantCode = \App\Models\SystemSetting::getVal('duitku_merchant_code');
                    $apiKey = \App\Models\SystemSetting::getVal('duitku_api_key');
                    $sandbox = (bool)\App\Models\SystemSetting::getVal('duitku_sandbox', true);
                    
                    $result = $sysDuitku->getTransactionStatus($orderId, [
                        'payment_duitku_merchant_code' => $merchantCode,
                        'payment_duitku_api_key' => $apiKey,
                        'payment_duitku_sandbox' => $sandbox,
                    ]);
                    $statusCode = $result['statusCode'] ?? null;
                    if ($statusCode === '00') {
                        $transaction->update(['status' => 'completed']);
                        $tenant->increment('qris_balance', (float) $transaction->total);
                        $this->posService->postCompletedPayment($transaction);

                        // Save real reference
                        if ($payment) {
                            $refVal = $result['reference'] ?? null;
                            $payData = $payment->payment_data ?? [];
                            $payData['real_reference'] = $refVal;
                            $payment->update([
                                'reference' => $refVal ?? $payment->reference,
                                'payment_data' => $payData
                            ]);
                        }

                        return response()->json([
                            'status'      => 'paid',
                            'transaction' => $transaction->fresh()->load(['items', 'payments', 'member', 'cashier']),
                        ]);
                    }
                    return response()->json([
                        'status'  => ($statusCode === '01' ? 'pending' : 'failed'),
                        'message' => $result['statusMessage'] ?? 'Transaksi belum dibayar.',
                    ]);
                }
            } catch (\Exception $e) {
                return response()->json([
                    'status'  => 'unknown',
                    'message' => 'Gagal memeriksa status QRIS Terpusat: ' . $e->getMessage()
                ], 500);
            }
        }

        $settings = $tenant->settings ?? [];
        try {
            $result = $this->duitku->getTransactionStatus($orderId, $settings);
            
            // Duitku returns statusCode: "00" for success/paid, "01" pending, "02" failed
            $statusCode = $result['statusCode'] ?? null;
            if ($statusCode === '00') {
                $transaction->update(['status' => 'completed']);
                $this->posService->postCompletedPayment($transaction);

                // Save real reference
                if ($payment) {
                    $refVal = $result['reference'] ?? null;
                    $payData = $payment->payment_data ?? [];
                    $payData['real_reference'] = $refVal;
                    $payment->update([
                        'reference' => $refVal ?? $payment->reference,
                        'payment_data' => $payData
                    ]);
                }

                return response()->json([
                    'status'      => 'paid',
                    'transaction' => $transaction->fresh()->load(['items', 'payments', 'member', 'cashier']),
                ]);
            }
            
            return response()->json([
                'status'  => ($statusCode === '01' ? 'pending' : 'failed'),
                'message' => $result['statusMessage'] ?? 'Transaksi belum dibayar.',
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'status'  => 'unknown',
                'message' => 'Gagal memeriksa status ke Duitku: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Kirim struk transaksi via WhatsApp berupa gambar PNG
     */
    public function sendWhatsappReceipt(Request $request, $id)
    {
        $request->validate([
            'phone' => 'required|string',
            'type'  => 'nullable|string|in:image,text',
        ]);

        $tenantId = $this->resolveTenantId($request);
        $transaction = Transaction::with(['items.product', 'payments', 'cashier', 'member', 'branch'])
            ->where('tenant_id', $tenantId)
            ->findOrFail($id);

        $tenant = Tenant::findOrFail($tenantId);
        if (!$tenant->hasModule('inwhatsapp')) {
            return response()->json(['message' => 'Modul WhatsApp (InWhatsApp) belum diaktifkan untuk toko Anda. Silakan aktifkan modul terlebih dahulu.'], 403);
        }

        // Verify that the WhatsApp gateway session is active/connected
        $inwhatsappUrl = \App\Models\SystemSetting::getVal('inwhatsapp_url') ?? env('INWHATSAPP_URL', 'http://localhost:5001');
        try {
            $statusResponse = \Illuminate\Support\Facades\Http::get(rtrim($inwhatsappUrl, '/') . '/status', [
                'sessionId' => 'tenant_' . $tenantId,
            ]);
            if ($statusResponse->successful()) {
                $statusData = $statusResponse->json();
                if (($statusData['status'] ?? 'disconnected') !== 'connected') {
                    return response()->json([
                        'message' => 'WhatsApp belum terhubung (belum scan QR code). Silakan buka menu Pengaturan Modul -> InWhatsApp Gateway untuk menautkan akun WhatsApp Anda.'
                    ], 422);
                }
            } else {
                return response()->json([
                    'message' => 'Gagal menghubungi server WhatsApp Gateway. Silakan periksa status server gateway Anda.'
                ], 422);
            }
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Gagal menghubungi server WhatsApp Gateway: ' . $e->getMessage()
            ], 422);
        }

        $settings = $tenant->settings ?? [];

        $phone = preg_replace('/\D/', '', $request->phone);
        if (str_starts_with($phone, '0')) {
            $phone = '62' . substr($phone, 1);
        } elseif (!str_starts_with($phone, '62')) {
            $phone = '62' . $phone;
        }

        if (empty($phone)) {
            return response()->json(['message' => 'Nomor WhatsApp tidak valid.'], 422);
        }

        try {
            $type = $request->input('type', 'image');

            if ($type === 'text') {
                $date = $transaction->created_at ? $transaction->created_at->format('d/m/Y H:i') : now()->format('d/m/Y H:i');
                $cashierName = $transaction->cashier ? $transaction->cashier->name : 'Kasir';
                $memberName = $transaction->member ? $transaction->member->name : 'Umum';

                $waMessage = "🧾 *NOTA PEMBAYARAN* 🧾\n"
                    . "*{$tenant->name}*\n\n"
                    . "Invoice: {$transaction->transaction_code}\n"
                    . "Tanggal: {$date}\n"
                    . "Kasir: {$cashierName}\n"
                    . "Pelanggan: {$memberName}\n"
                    . "---------------------------------\n";

                foreach ($transaction->items as $item) {
                    $prodName = $item->product_name ?? $item->product?->name ?? 'Produk';
                    $qtyFloat = (float) $item->quantity;
                    $waMessage .= "• {$prodName}\n"
                        . "  {$qtyFloat} x Rp " . number_format($item->unit_price, 0, ',', '.') . " = Rp " . number_format($item->subtotal ?? ($item->quantity * $item->unit_price), 0, ',', '.') . "\n";
                }

                $waMessage .= "---------------------------------\n"
                    . "Subtotal: Rp " . number_format($transaction->subtotal, 0, ',', '.') . "\n";

                if ($transaction->discount_amount > 0) {
                    $waMessage .= "Diskon: -Rp " . number_format($transaction->discount_amount, 0, ',', '.') . "\n";
                }
                if (($transaction->tax_amount + $transaction->service_charge) > 0) {
                    $taxLabel = $settings['tax_label'] ?? 'Pajak/Layanan';
                    $waMessage .= "{$taxLabel}: +Rp " . number_format($transaction->tax_amount + $transaction->service_charge, 0, ',', '.') . "\n";
                }

                $payment = $transaction->payments->first();
                $payData = $payment ? $payment->payment_data : [];
                if (is_string($payData)) {
                    $payData = json_decode($payData, true) ?? [];
                }
                $adminFee = (float) ($payData['admin_fee'] ?? 0);

                if ($adminFee > 0) {
                    $waMessage .= "Biaya Admin QRIS: +Rp " . number_format($adminFee, 0, ',', '.') . "\n";
                    $waMessage .= "TOTAL BAYAR: Rp " . number_format($transaction->total + $adminFee, 0, ',', '.') . "\n";
                } else {
                    $waMessage .= "TOTAL: Rp " . number_format($transaction->total, 0, ',', '.') . "\n";
                }

                $paidAmount = 0;
                foreach ($transaction->payments as $p) {
                    $pData = $p->payment_data ?? [];
                    if (is_string($pData)) {
                        $pData = json_decode($pData, true) ?? [];
                    }
                    $pAdminFee = (float) ($pData['admin_fee'] ?? 0);
                    $pPayAmount = $pData['payment_amount'] ?? ($p->amount + $pAdminFee);
                    $paidAmount += $pPayAmount;
                    $waMessage .= "Bayar (" . strtoupper($p->method === 'qris_shared' ? 'QRIS TERPUSAT' : $p->method) . "): Rp " . number_format($pPayAmount, 0, ',', '.') . "\n";
                }
                if ($paidAmount == 0) {
                    $paidAmount = $transaction->total + $adminFee;
                    $waMessage .= "Bayar: Rp " . number_format($paidAmount, 0, ',', '.') . "\n";
                }
                $changeAmount = $transaction->change_amount ?? max(0, $paidAmount - ($transaction->total + $adminFee));
                $waMessage .= "Kembalian: Rp " . number_format($changeAmount, 0, ',', '.') . "\n\n";

                $footerText = $settings['receipt_footer'] ?? 'Terima kasih telah berbelanja di outlet kami!';
                $waMessage .= $footerText;

                $whatsappService = app(\App\Services\WhatsappService::class);
                $sent = $whatsappService->sendMessage(
                    $phone,
                    $waMessage,
                    'text',
                    null,
                    'tenant_' . $tenant->id,
                    $settings['blast_delay'] ?? 5
                );

                if ($sent) {
                    return response()->json(['message' => 'Struk berupa teks berhasil ditambahkan ke antrean WhatsApp untuk ' . $phone]);
                } else {
                    return response()->json(['message' => $whatsappService->getLastError() ?: 'Gagal mengirim teks via WhatsApp.'], 422);
                }
            }

            // Load logo if exists
            $logoImage = null;
            $logoHeight = 0;
            $newW = 0;
            $newH = 0;
            $origW = 0;
            $origH = 0;

            if ($tenant->logo) {
                $logoPath = storage_path('app/public/' . $tenant->logo);
                if (file_exists($logoPath)) {
                    $info = @getimagesize($logoPath);
                    if ($info) {
                        $mime = $info['mime'];
                        if ($mime === 'image/png') {
                            $logoImage = @imagecreatefrompng($logoPath);
                        } elseif ($mime === 'image/jpeg' || $mime === 'image/jpg') {
                            $logoImage = @imagecreatefromjpeg($logoPath);
                        } elseif ($mime === 'image/webp') {
                            $logoImage = @imagecreatefromwebp($logoPath);
                        }
                    }
                }
            }

            if ($logoImage) {
                $origW = imagesx($logoImage);
                $origH = imagesy($logoImage);
                $maxW = 120;
                $maxH = 50;
                
                $ratio = $origW / $origH;
                if ($origW > $maxW || $origH > $maxH) {
                    if ($maxW / $ratio <= $maxH) {
                        $newW = $maxW;
                        $newH = (int)round($maxW / $ratio);
                    } else {
                        $newH = $maxH;
                        $newW = (int)round($maxH * $ratio);
                    }
                } else {
                    $newW = $origW;
                    $newH = $origH;
                }
                $logoHeight = $newH + 10; // height + spacing
            }

            // Generate PNG receipt layout using GD
            $lines = [];

            // Header info
            $storeName = $tenant->name ?? $transaction->branch?->name ?? 'Toko';
            $storeAddr = $tenant->address ?? $transaction->branch?->address ?? '';
            $storePhone = $tenant->phone ?? $transaction->branch?->phone ?? '';
            $storeEmail = $tenant->email ?? '';
            $socialMedia = $settings['social_media'] ?? '';

            // Wrap store name
            $wrappedStoreName = wordwrap($storeName, 30, "\n", true);
            foreach (explode("\n", $wrappedStoreName) as $sl) {
                $lines[] = ['type' => 'text', 'text' => trim($sl), 'align' => 'center', 'font' => 5];
            }

            if ($storeAddr && ($settings['receipt_show_address'] ?? true) !== false) {
                $wrappedAddr = wordwrap($storeAddr, 45, "\n", true);
                foreach (explode("\n", $wrappedAddr) as $al) {
                    $lines[] = ['type' => 'text', 'text' => trim($al), 'align' => 'center', 'font' => 2];
                }
            }
            if ($storePhone && ($settings['receipt_show_phone'] ?? true) !== false) {
                $lines[] = ['type' => 'text', 'text' => "Telp: " . $storePhone, 'align' => 'center', 'font' => 2];
            }
            if ($storeEmail && ($settings['receipt_show_email'] ?? false) == true) {
                $lines[] = ['type' => 'text', 'text' => $storeEmail, 'align' => 'center', 'font' => 2];
            }
            if ($socialMedia) {
                $lines[] = ['type' => 'text', 'text' => $socialMedia, 'align' => 'center', 'font' => 2];
            }

            $lines[] = ['type' => 'divider'];

            // Invoice info
            $lines[] = ['type' => 'spread', 'left' => 'No. Invoice', 'right' => $transaction->transaction_code, 'font' => 3];
            $lines[] = ['type' => 'spread', 'left' => 'Tanggal', 'right' => $transaction->created_at ? $transaction->created_at->format('d/m/Y H:i') : now()->format('d/m/Y H:i'), 'font' => 3];
            $lines[] = ['type' => 'spread', 'left' => 'Kasir', 'right' => $transaction->cashier ? $transaction->cashier->name : 'Kasir', 'font' => 3];
            if ($transaction->member) {
                $lines[] = ['type' => 'spread', 'left' => 'Pelanggan', 'right' => $transaction->member->name, 'font' => 3];
            }
            if ($transaction->queue_number) {
                $paddedQueue = str_pad($transaction->queue_number, 3, '0', STR_PAD_LEFT);
                $lines[] = ['type' => 'spread', 'left' => 'Antrian', 'right' => 'A-' . $paddedQueue, 'font' => 3];
            }
            if ($transaction->table_number) {
                $lines[] = ['type' => 'spread', 'left' => 'Nomor Meja', 'right' => 'Meja ' . $transaction->table_number . ' (' . strtoupper($transaction->order_type ?? 'dine_in') . ')', 'font' => 3];
            }

            $lines[] = ['type' => 'divider'];

            // Items
            $items = $transaction->items ?? [];
            foreach ($items as $item) {
                // Product Name (left-aligned, wrapped if too long)
                $productName = $item->product_name ?? $item->product?->name ?? 'Produk';
                $wrappedLines = wordwrap($productName, 40, "\n", true);
                $nameLines = explode("\n", $wrappedLines);
                foreach ($nameLines as $idx => $nl) {
                    $lines[] = ['type' => 'text', 'text' => trim($nl), 'align' => 'left', 'font' => 3];
                }
                
                // Quantity x Price and Subtotal
                $qtyFloat = (float) $item->quantity;
                $qtyPriceText = $qtyFloat . ' x ' . number_format($item->unit_price, 0, ',', '.');
                $subtotalText = number_format($item->subtotal ?? ($item->quantity * $item->unit_price), 0, ',', '.');
                $lines[] = ['type' => 'spread', 'left' => '  ' . $qtyPriceText, 'right' => $subtotalText, 'font' => 3];
            }

            $lines[] = ['type' => 'divider'];

            // Totals
            $lines[] = ['type' => 'spread', 'left' => 'Subtotal', 'right' => number_format($transaction->subtotal, 0, ',', '.'), 'font' => 3];
            if ($transaction->discount_amount > 0) {
                $lines[] = ['type' => 'spread', 'left' => 'Diskon', 'right' => '-' . number_format($transaction->discount_amount, 0, ',', '.'), 'font' => 3];
            }
            if ($transaction->point_value > 0) {
                $ptsText = 'Poin Digunakan (-' . number_format($transaction->point_redeemed ?? 0, 0, ',', '.') . ' Pts)';
                $lines[] = ['type' => 'spread', 'left' => $ptsText, 'right' => '-' . number_format($transaction->point_value, 0, ',', '.'), 'font' => 3];
            }
            if (($transaction->tax_amount + $transaction->service_charge) > 0) {
                $taxLabel = $settings['tax_label'] ?? 'Pajak/Layanan';
                $lines[] = ['type' => 'spread', 'left' => $taxLabel, 'right' => '+' . number_format($transaction->tax_amount + $transaction->service_charge, 0, ',', '.'), 'font' => 3];
            }

            $lines[] = ['type' => 'double-divider'];

            $payment = $transaction->payments->first();
            $payData = $payment ? $payment->payment_data : [];
            if (is_string($payData)) {
                $payData = json_decode($payData, true) ?? [];
            }
            $adminFee = (float) ($payData['admin_fee'] ?? 0);

            if ($adminFee > 0) {
                $lines[] = ['type' => 'spread', 'left' => 'TOTAL BELANJA', 'right' => number_format($transaction->total, 0, ',', '.'), 'font' => 3];
                $lines[] = ['type' => 'spread', 'left' => 'Biaya Admin QRIS', 'right' => '+' . number_format($adminFee, 0, ',', '.'), 'font' => 3];
                $lines[] = ['type' => 'double-divider'];
                $lines[] = ['type' => 'spread', 'left' => 'TOTAL BAYAR', 'right' => number_format($transaction->total + $adminFee, 0, ',', '.'), 'font' => 3];
            } else {
                $lines[] = ['type' => 'spread', 'left' => 'TOTAL', 'right' => number_format($transaction->total, 0, ',', '.'), 'font' => 3];
            }

            $lines[] = ['type' => 'double-divider'];

            // Payments
            $payments = $transaction->payments ?? [];
            foreach ($payments as $p) {
                $pData = $p->payment_data ?? [];
                if (is_string($pData)) {
                    $pData = json_decode($pData, true) ?? [];
                }
                $pAdminFee = (float) ($pData['admin_fee'] ?? 0);
                $pPayAmount = $pData['payment_amount'] ?? ($p->amount + $pAdminFee);
                $lines[] = ['type' => 'spread', 'left' => 'Bayar (' . strtoupper($p->method === 'qris_shared' ? 'QRIS TERPUSAT' : $p->method) . ')', 'right' => number_format($pPayAmount, 0, ',', '.'), 'font' => 3];
            }
            if ($transaction->change_amount !== null && $transaction->change_amount !== '') {
                $paidAmount = 0;
                foreach ($payments as $p) {
                    $pData = $p->payment_data ?? [];
                    $pAdminFee = (float) ($pData['admin_fee'] ?? 0);
                    $paidAmount += $pData['payment_amount'] ?? ($p->amount + $pAdminFee);
                }
                if ($paidAmount == 0) {
                    $paidAmount = $transaction->total + $adminFee;
                }
                $changeAmount = $transaction->change_amount ?? max(0, $paidAmount - ($transaction->total + $adminFee));
                $lines[] = ['type' => 'spread', 'left' => 'Kembalian', 'right' => number_format($changeAmount, 0, ',', '.'), 'font' => 3];
            }

            // Poin
            if ($transaction->point_earned > 0 || ($transaction->member && isset($transaction->member->total_points))) {
                $lines[] = ['type' => 'empty'];
                if ($transaction->point_earned > 0) {
                    $lines[] = ['type' => 'spread', 'left' => 'Poin Diperoleh:', 'right' => '+' . $transaction->point_earned . ' Pts', 'font' => 3];
                }
                if ($transaction->member) {
                    $lines[] = ['type' => 'spread', 'left' => 'Sisa Poin Member:', 'right' => number_format($transaction->member->total_points, 0, ',', '.') . ' Pts', 'font' => 3];
                }
            }

            $lines[] = ['type' => 'divider'];

            // Footer
            $footerText = $settings['receipt_footer'] ?? 'Terima kasih atas kunjungan Anda';
            $wrappedFooter = wordwrap($footerText, 40, "\n", true);
            $footerLines = explode("\n", $wrappedFooter);
            foreach ($footerLines as $fl) {
                $lines[] = ['type' => 'text', 'text' => trim($fl), 'align' => 'center', 'font' => 3];
            }

            // Calculate heights
            $calculateLineHeight = function($line) {
                $font = $line['font'] ?? 3;
                if ($font == 5) return 22;
                if ($font == 2) return 14;
                return 18;
            };

            $totalHeight = 40 + $logoHeight;
            foreach ($lines as $line) {
                if ($line['type'] === 'divider' || $line['type'] === 'double-divider') {
                    $totalHeight += 12;
                } elseif ($line['type'] === 'empty') {
                    $totalHeight += 10;
                } else {
                    $totalHeight += $calculateLineHeight($line);
                }
            }

            // Create GD Image
            $im = imagecreatetruecolor(360, $totalHeight);
            $white = imagecolorallocate($im, 255, 255, 255);
            $black = imagecolorallocate($im, 0, 0, 0);

            imagefill($im, 0, 0, $white);

            $y = 20;

            // Draw logo centered
            if ($logoImage) {
                $logoX = (int)round((360 - $newW) / 2);
                imagecopyresampled($im, $logoImage, $logoX, $y, 0, 0, $newW, $newH, $origW, $origH);
                imagedestroy($logoImage);
                $y += $newH + 10;
            }

            foreach ($lines as $line) {
                if ($line['type'] === 'divider') {
                    imageline($im, 20, $y + 6, 340, $y + 6, $black);
                    $y += 12;
                } elseif ($line['type'] === 'double-divider') {
                    imageline($im, 20, $y + 4, 340, $y + 4, $black);
                    imageline($im, 20, $y + 7, 340, $y + 7, $black);
                    $y += 12;
                } elseif ($line['type'] === 'empty') {
                    $y += 10;
                } else {
                    $font = $line['font'] ?? 3;
                    $fontWidth = imagefontwidth($font);
                    $lineHeight = $calculateLineHeight($line);

                    if ($line['type'] === 'spread') {
                        $left = $line['left'] ?? '';
                        $right = $line['right'] ?? '';
                        
                        // Draw left
                        imagestring($im, $font, 20, $y, $left, $black);
                        
                        // Draw right
                        $rightX = 340 - (strlen($right) * $fontWidth);
                        imagestring($im, $font, $rightX, $y, $right, $black);
                    } else {
                        $text = $line['text'] ?? '';
                        $align = $line['align'] ?? 'left';
                        $len = strlen($text);
                        $textWidth = $len * $fontWidth;

                        if ($align === 'center') {
                            $x = (int)round((360 - $textWidth) / 2);
                        } elseif ($align === 'right') {
                            $x = 340 - $textWidth;
                        } else {
                            $x = 20;
                        }

                        imagestring($im, $font, $x, $y, $text, $black);
                    }
                    $y += $lineHeight;
                }
            }

            ob_start();
            imagepng($im);
            $pngData = ob_get_clean();
            imagedestroy($im);

            $filename = 'receipts/receipt-' . $transaction->transaction_code . '-' . time() . '.png';
            \Illuminate\Support\Facades\Storage::disk('public')->put($filename, $pngData);
            $imageUrl = \Illuminate\Support\Facades\Storage::disk('public')->url($filename);

            if (!str_starts_with($imageUrl, 'http')) {
                $imageUrl = rtrim(config('app.url', 'http://localhost'), '/') . '/' . ltrim($imageUrl, '/');
            }

            // Call WhatsApp Service to send image
            $caption = "Terima kasih telah berbelanja di *{$storeName}* 😊\n\n"
                . "Nota pembelian Anda kami lampirkan pada gambar di atas.\n\n"
                . "Jika ada pertanyaan terkait pesanan atau produk yang dibeli, silakan hubungi kami.\n\n"
                . "Semoga puas dengan pelayanan kami 🙏";

            $whatsappService = app(\App\Services\WhatsappService::class);
            $sent = $whatsappService->sendMessage(
                $phone,
                $caption,
                'image',
                $imageUrl,
                'tenant_' . $tenant->id,
                $settings['blast_delay'] ?? 5
            );

            if ($sent) {
                return response()->json(['message' => 'Struk berupa gambar PNG berhasil dikirim/ditambahkan ke antrean WhatsApp untuk ' . $phone]);
            } else {
                return response()->json(['message' => $whatsappService->getLastError() ?: 'Gagal mengirim gambar via WhatsApp.'], 422);
            }
        } catch (\Exception $e) {
            return response()->json(['message' => 'Error: ' . $e->getMessage()], 500);
        }
    }

    public function ppobTransactions(Request $request)
    {
        $tenantId = $this->resolveTenantId($request);
        $branchId = $this->resolveBranchId($request);

        $transactions = \App\Models\PpobTransaction::with(['ppobProduct.category'])
            ->where('tenant_id', $tenantId)
            ->when($branchId, fn($q) => $q->where('branch_id', $branchId))
            ->when($request->status, fn($q) => $q->where('status', $request->status))
            ->when($request->search, function($q) use ($request) {
                $q->where(function($sub) use ($request) {
                    $sub->where('customer_no', 'like', "%{$request->search}%")
                        ->orWhere('ref_id', 'like', "%{$request->search}%");
                });
            })
            ->latest()
            ->paginate($request->per_page ?? 15);

        return response()->json($transactions);
    }

    public function checkPpobStatus(Request $request, string $refId)
    {
        $tenantId = $this->resolveTenantId($request);
        $ppobTrx = \App\Models\PpobTransaction::where('ref_id', $refId)
            ->where('tenant_id', $tenantId)
            ->firstOrFail();

        $digiflazz = app(\App\Services\DigiflazzService::class);
        try {
            $checkRes = $digiflazz->checkTransaction($refId);
            if (isset($checkRes['data'])) {
                $digiflazz->handleCallback($checkRes);
                $ppobTrx->refresh();
            }
            return response()->json([
                'status' => 'success',
                'message' => 'Status transaksi diperbarui.',
                'ppob_transaction' => $ppobTrx->load('ppobProduct.category')
            ]);
        } catch (\Exception $e) {
            return response()->json(['message' => 'Gagal cek status: ' . $e->getMessage()], 422);
        }
    }
    /**
     * Generate receipt PNG and return the public URL.
     * Does NOT require InWhatsApp module — used for manual share from device.
     */
    public function generateReceiptPng(Request $request, $id)
    {
        $tenantId = $this->resolveTenantId($request);
        $transaction = Transaction::with(['items.product', 'payments', 'cashier', 'member', 'branch'])
            ->where('tenant_id', $tenantId)
            ->findOrFail($id);

        $tenant = Tenant::findOrFail($tenantId);
        $settings = $tenant->settings ?? [];
        $storeName = $tenant->name ?? 'Toko';

        try {
            // -- Logo --
            $logoImage = null;
            $logoHeight = 0;
            $newW = 0; $newH = 0; $origW = 0; $origH = 0;

            if ($tenant->logo) {
                $logoPath = storage_path('app/public/' . $tenant->logo);
                if (file_exists($logoPath)) {
                    $info = @getimagesize($logoPath);
                    if ($info) {
                        $mime = $info['mime'];
                        if ($mime === 'image/png')  $logoImage = @imagecreatefrompng($logoPath);
                        elseif (in_array($mime, ['image/jpeg','image/jpg'])) $logoImage = @imagecreatefromjpeg($logoPath);
                        elseif ($mime === 'image/webp') $logoImage = @imagecreatefromwebp($logoPath);
                    }
                }
            }

            if ($logoImage) {
                $origW = imagesx($logoImage);
                $origH = imagesy($logoImage);
                $maxW = 120; $maxH = 50;
                $ratio = min($maxW / $origW, $maxH / $origH);
                $newW = (int)round($origW * $ratio);
                $newH = (int)round($origH * $ratio);
                $logoHeight = $newH + 10;
            }

            // -- Build lines --
            $date = $transaction->created_at ? $transaction->created_at->format('d/m/Y H:i') : now()->format('d/m/Y H:i');
            $cashierName = $transaction->cashier?->name ?? 'Kasir';
            $memberName  = $transaction->member?->name ?? 'Umum';
            $branchName  = $transaction->branch?->name ?? '';
            $lines = [];
            $lines[] = ['text' => $storeName, 'bold' => true, 'center' => true];
            if ($branchName) $lines[] = ['text' => $branchName, 'center' => true];
            if (!empty($settings['store_address'])) $lines[] = ['text' => $settings['store_address'], 'center' => true];
            $lines[] = ['text' => ''];
            $lines[] = ['text' => 'Invoice : ' . ($transaction->transaction_code ?? '-')];
            $lines[] = ['text' => 'Tanggal : ' . $date];
            $lines[] = ['text' => 'Kasir   : ' . $cashierName];
            $lines[] = ['text' => 'Pelanggan: ' . $memberName];
            $lines[] = ['text' => str_repeat('-', 32)];
            $lines[] = ['text' => 'Item Pembelian:', 'bold' => true];

            foreach ($transaction->items as $item) {
                $prodName  = $item->product_name ?? $item->product?->name ?? 'Produk';
                $unitPrice = number_format($item->unit_price ?? 0, 0, ',', '.');
                $subtotal  = number_format($item->subtotal ?? ($item->quantity * ($item->unit_price ?? 0)), 0, ',', '.');
                $qtyFloat  = (float) $item->quantity;
                $lines[] = ['text' => '  ' . $prodName];
                $lines[] = ['text' => '  ' . $qtyFloat . ' x Rp ' . $unitPrice . ' = Rp ' . $subtotal];
            }

            $lines[] = ['text' => str_repeat('-', 32)];
            $lines[] = ['text' => 'Subtotal : Rp ' . number_format($transaction->subtotal ?? 0, 0, ',', '.')];
            if (($transaction->discount_amount ?? 0) > 0) {
                $lines[] = ['text' => 'Diskon   : -Rp ' . number_format($transaction->discount_amount, 0, ',', '.')];
            }
            if (($transaction->tax_amount ?? 0) > 0) {
                $taxLabel = $settings['tax_label'] ?? 'Pajak';
                $lines[] = ['text' => $taxLabel . '    : +Rp ' . number_format($transaction->tax_amount, 0, ',', '.')];
            }
            $grandTotal = $transaction->grand_total ?? $transaction->total ?? 0;
            $payment = $transaction->payments->first();
            $payData = $payment ? $payment->payment_data : [];
            if (is_string($payData)) {
                $payData = json_decode($payData, true) ?? [];
            }
            $adminFee = (float) ($payData['admin_fee'] ?? 0);

            if ($adminFee > 0) {
                $lines[] = ['text' => 'TOTAL BELANJA: Rp ' . number_format($grandTotal, 0, ',', '.')];
                $lines[] = ['text' => 'Biaya Admin: +Rp ' . number_format($adminFee, 0, ',', '.')];
                $lines[] = ['text' => str_repeat('-', 32)];
                $lines[] = ['text' => 'TOTAL BAYAR  : Rp ' . number_format($grandTotal + $adminFee, 0, ',', '.'), 'bold' => true];
            } else {
                $lines[] = ['text' => 'TOTAL    : Rp ' . number_format($grandTotal, 0, ',', '.'), 'bold' => true];
            }

            $payAmount = $payData['payment_amount'] ?? ($payment?->amount ?? $grandTotal);
            if ($adminFee > 0 && !isset($payData['payment_amount'])) {
                $payAmount = $grandTotal + $adminFee;
            }
            $method = strtoupper($payment?->method === 'qris_shared' ? 'QRIS TERPUSAT' : ($payment?->method ?? $transaction->payment_method ?? 'TUNAI'));
            $lines[] = ['text' => 'Bayar    : Rp ' . number_format($payAmount, 0, ',', '.')];
            $lines[] = ['text' => 'Metode   : ' . $method];
            $change = max(0, $payAmount - ($grandTotal + $adminFee));
            if ($change > 0) $lines[] = ['text' => 'Kembali  : Rp ' . number_format($change, 0, ',', '.')];
            $lines[] = ['text' => str_repeat('-', 32)];
            $footer = $settings['receipt_footer'] ?? 'Terima Kasih! Selamat Berbelanja Kembali';
            $lines[] = ['text' => $footer, 'center' => true];

            // -- Canvas --
            $font = 2; $fw = imagefontwidth($font); $fh = imagefontheight($font);
            $canvasWidth = 280; $lineHeight = $fh + 4;
            $canvasHeight = $logoHeight + count($lines) * $lineHeight + 40;
            $im = imagecreatetruecolor($canvasWidth, $canvasHeight);
            $white = imagecolorallocate($im, 255, 255, 255);
            $black = imagecolorallocate($im, 0, 0, 0);
            imagefill($im, 0, 0, $white);

            $y = 20;
            if ($logoImage) {
                $resized = imagecreatetruecolor($newW, $newH);
                imagecopyresampled($resized, $logoImage, 0, 0, 0, 0, $newW, $newH, $origW, $origH);
                $lx = (int)(($canvasWidth - $newW) / 2);
                imagecopy($im, $resized, $lx, $y, 0, 0, $newW, $newH);
                $y += $logoHeight;
                imagedestroy($resized);
                imagedestroy($logoImage);
            }

            foreach ($lines as $line) {
                $text   = $line['text'] ?? '';
                $bold   = $line['bold'] ?? false;
                $center = $line['center'] ?? false;
                $fUsed  = $bold ? 3 : $font;
                $twUsed = imagefontwidth($fUsed) * strlen($text);
                $x      = $center ? max(0, (int)(($canvasWidth - $twUsed) / 2)) : 20;
                imagestring($im, $fUsed, $x, $y, $text, $black);
                $y += $lineHeight;
            }

            ob_start();
            imagepng($im);
            $pngData = ob_get_clean();
            imagedestroy($im);

            $filename = 'receipts/receipt-' . $transaction->transaction_code . '-' . time() . '.png';
            \Illuminate\Support\Facades\Storage::disk('public')->put($filename, $pngData);
            $imageUrl = \Illuminate\Support\Facades\Storage::disk('public')->url($filename);

            if (!str_starts_with($imageUrl, 'http')) {
                $imageUrl = rtrim(config('app.url', 'http://localhost'), '/') . '/' . ltrim($imageUrl, '/');
            }

            return response()->json(['url' => $imageUrl, 'filename' => basename($filename)]);

        } catch (\Exception $e) {
            return response()->json(['message' => 'Gagal generate struk: ' . $e->getMessage()], 500);
        }
    }
}

