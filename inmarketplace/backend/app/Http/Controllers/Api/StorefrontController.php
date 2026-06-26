<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Tenant;
use App\Models\Category;
use App\Models\Product;
use App\Models\Member;
use App\Models\Transaction;
use App\Models\TransactionItem;
use App\Models\Branch;
use App\Models\Stock;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class StorefrontController extends Controller
{
    /**
     * Get Store branding, theme settings, and active categories
     */
    public function storeInfo(Request $request)
    {
        $tenant = $this->resolvePublicTenant($request);

        // Get or build branding config from settings safely
        $settings = $tenant->settings;
        if (is_string($settings)) {
            $settings = json_decode($settings, true) ?? [];
        }
        if (!is_array($settings)) {
            $settings = [];
        }

        $branding = $settings['inmarketplace'] ?? [];
        $tiktokIntegration = $settings['tiktok_integration'] ?? null;

        // Harmonious default palettes for glassmorphism / dark modes
        $defaultBranding = [
            'theme_color' => '#6366f1', // Indigo
            'theme_style' => 'custom_builder',
            'font_family' => 'Outfit',
            'hero_title' => $tenant->name,
            'hero_subtitle' => 'Integrasikan inventaris toko fisik Anda dengan website e-commerce instan siap pakai.',
            'logo_url' => $tenant->logo ? asset('storage/' . $tenant->logo) : 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=200',
            'banner_url' => 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&q=80&w=1600',
            'phone' => $tenant->phone ?? '628123456789',
            'address' => $tenant->address ?? 'Indonesia',
            'social_instagram' => '',
            'social_facebook' => '',
            'social_tiktok' => '',
            'bank_name' => '',
            'bank_account_number' => '',
            'bank_account_name' => '',
        ];

        $mergedBranding = array_merge($defaultBranding, $branding);

        // Retrieve active product categories
        $categories = Category::where('tenant_id', $tenant->id)
            ->where('is_active', true)
            ->orderBy('sort_order', 'asc')
            ->get();

        $hasInkasir = false;
        try {
            $inkasirUrl = env('INKASIR_API_URL', 'https://backend.inkasir.com');
            $response = Http::timeout(3)->get(rtrim($inkasirUrl, '/') . '/api/public/check-tenant/' . $tenant->slug);
            if ($response->successful()) {
                $hasInkasir = (bool) ($response->json()['exists'] ?? false);
            }
        } catch (\Exception $e) {
            \Illuminate\Support\Facades\Log::warning('Failed to reach InKasir API to check tenant: ' . $e->getMessage());
        }

        return response()->json([
            'success' => true,
            'tenant' => [
                'id' => $tenant->id,
                'name' => $tenant->name,
                'slug' => $tenant->slug,
                'logo' => $tenant->logo,
                'phone' => $tenant->phone,
                'address' => $tenant->address,
                'city' => $tenant->city,
                'province' => $tenant->province,
                'has_inkasir_account' => $hasInkasir,
                'tiktok_integration' => $tiktokIntegration,
            ],
            'branding' => $mergedBranding,
            'categories' => $categories
        ]);
    }

    /**
     * Get active products catalog with real-time stock from main branch
     */
    public function products(Request $request)
    {
        $tenant = $this->resolvePublicTenant($request);
        $mainBranch = $tenant->mainBranch;
        $branchId = $mainBranch ? $mainBranch->id : null;

        $query = Product::with(['category', 'variants'])
            ->where('tenant_id', $tenant->id)
            ->active();

        // Filters
        if ($request->filled('category_id')) {
            $query->where('category_id', $request->category_id);
        }

        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('sku', 'like', "%{$search}%")
                  ->orWhere('barcode', 'like', "%{$search}%");
            });
        }

        $products = $query->latest()->get()->map(function($product) use ($branchId) {
            // Attach live stock
            $product->stock = $branchId ? $product->getStockForBranch($branchId) : 0;
            $product->variant_stocks = $branchId ? $product->getVariantStocksForBranch($branchId) : [];
            return $product;
        });

        return response()->json([
            'success' => true,
            'products' => $products
        ]);
    }

    /**
     * Calculate Shipping Cost (Mock or Real RajaOngkir)
     */
    public function shippingCost(Request $request)
    {
        $request->validate([
            'destination' => 'required|string',
            'weight' => 'required|numeric|min:1',
            'courier' => 'required|string|in:jne,pos,tiki,sicepat,jnt',
        ]);

        $apiKey = env('RAJAONGKIR_API_KEY');

        // Provide robust mock response if API key is not set
        if (!$apiKey) {
            $rates = [
                'jne' => [
                    ['service' => 'REG', 'description' => 'Layanan Reguler', 'cost' => 15000, 'etd' => '2-3 Hari'],
                    ['service' => 'YES', 'description' => 'Yakin Esok Sampai', 'cost' => 28000, 'etd' => '1 Hari'],
                ],
                'pos' => [
                    ['service' => 'Kilat Khusus', 'description' => 'Pos Kilat Khusus', 'cost' => 13000, 'etd' => '3-5 Hari'],
                ],
                'tiki' => [
                    ['service' => 'REG', 'description' => 'Reguler Service', 'cost' => 14000, 'etd' => '2-3 Hari'],
                ],
                'sicepat' => [
                    ['service' => 'SIUNTUK', 'description' => 'Sicepat Reguler', 'cost' => 14000, 'etd' => '2-3 Hari'],
                ],
                'jnt' => [
                    ['service' => 'EZ', 'description' => 'J&T EZ', 'cost' => 17000, 'etd' => '1-2 Hari'],
                ]
            ];

            $courierKey = strtolower($request->courier);
            $selectedRates = $rates[$courierKey] ?? [
                ['service' => 'REG', 'description' => 'Layanan Reguler', 'cost' => 15000, 'etd' => '2-3 Hari']
            ];

            return response()->json([
                'success' => true,
                'provider' => 'mock-rajaongkir',
                'results' => [
                    [
                        'code' => $request->courier,
                        'name' => strtoupper($request->courier),
                        'costs' => collect($selectedRates)->map(function($rate) {
                            return [
                                'service' => $rate['service'],
                                'description' => $rate['description'],
                                'cost' => [
                                    [
                                        'value' => $rate['cost'],
                                        'etd' => $rate['etd'],
                                        'note' => ''
                                    ]
                                ]
                            ];
                        })->toArray()
                    ]
                ]
            ]);
        }

        // Real RajaOngkir API request
        try {
            $response = Http::withHeaders([
                'key' => $apiKey
            ])->post('https://api.rajaongkir.com/starter/cost', [
                'origin' => '501', // Default Yogyakarta / configured origin
                'destination' => $request->destination,
                'weight' => $request->weight,
                'courier' => $request->courier
            ]);

            if ($response->successful()) {
                return response()->json([
                    'success' => true,
                    'provider' => 'rajaongkir',
                    'results' => $response->json()['rajaongkir']['results']
                ]);
            }

            throw new \Exception('RajaOngkir error: ' . $response->body());

        } catch (\Exception $e) {
            Log::error('RajaOngkir API Failed, falling back to mock: ' . $e->getMessage());
            // Safe fallback
            return response()->json([
                'success' => true,
                'provider' => 'mock-fallback',
                'results' => [
                    [
                        'code' => $request->courier,
                        'name' => strtoupper($request->courier) . ' (Fallback)',
                        'costs' => [
                            [
                                'service' => 'REG',
                                'description' => 'Layanan Reguler (Fallback)',
                                'cost' => [
                                    [
                                        'value' => 15000,
                                        'etd' => '2-3 Hari',
                                        'note' => ''
                                    ]
                                ]
                            ]
                        ]
                    ]
                ]
            ]);
        }
    }

    /**
     * Store Checkout details & Create Pending POS Transaction & Get Duitku payment details
     */
    public function checkout(Request $request)
    {
        $tenant = $this->resolvePublicTenant($request);

        $request->validate([
            'customer_name' => 'required|string|max:150',
            'customer_phone' => 'required|string|max:20',
            'customer_email' => 'nullable|email|max:100',
            'customer_address' => 'required|string',
            'customer_city' => 'required|string',
            'shipping_courier' => 'required|string',
            'shipping_service' => 'required|string',
            'shipping_cost' => 'required|numeric',
            'member_code' => 'nullable|string',
            'point_redeemed' => 'nullable|numeric|min:0',
            'payment_method' => 'nullable|string|in:qris,bank_transfer',
            'items' => 'required|array|min:1',
            'items.*.product_id' => 'required|integer|exists:products,id',
            'items.*.variant_id' => 'nullable|integer',
            'items.*.quantity' => 'required|numeric|min:0.01',
        ]);

        $mainBranch = $tenant->mainBranch;
        if (!$mainBranch) {
            return response()->json([
                'success' => false,
                'message' => 'Toko ini belum mengonfigurasi cabang utama. Silakan hubungi merchant.'
            ], 422);
        }

        // Validate member
        $member = $request->input('member');
        if (!$member) {
            return response()->json([
                'success' => false,
                'message' => 'Silakan verifikasi nomor WhatsApp Anda terlebih dahulu.'
            ], 401);
        }

        $discountAmount = 0;
        if ($request->filled('point_redeemed') && $request->point_redeemed > 0) {
            if ($member->total_points < $request->point_redeemed) {
                return response()->json([
                    'success' => false,
                    'message' => 'Poin member tidak mencukupi.'
                ], 422);
            }
            $discountAmount = floatval($request->point_redeemed);
        }

        $subtotal = 0;
        $transactionItemsData = [];

        foreach ($request->items as $itemData) {
            $product = Product::where('tenant_id', $tenant->id)->findOrFail($itemData['product_id']);
            $unitPrice = floatval($product->sell_price);
            $basePrice = floatval($product->base_price);
            $variantName = '';

            if (!empty($itemData['variant_id'])) {
                $variant = $product->variants()->findOrFail($itemData['variant_id']);
                $unitPrice = floatval($variant->price);
                $basePrice = floatval($variant->base_price);
                $variantName = ' (' . $variant->name . ' ' . $variant->value . ')';
            }

            $itemSubtotal = $unitPrice * floatval($itemData['quantity']);
            $subtotal += $itemSubtotal;

            $transactionItemsData[] = [
                'product_id' => $product->id,
                'product_name' => $product->name . $variantName,
                'barcode' => $product->barcode,
                'sku' => $product->sku,
                'quantity' => $itemData['quantity'],
                'unit_price' => $unitPrice,
                'base_price' => $basePrice,
                'discount_amount' => 0,
                'subtotal' => $itemSubtotal,
                'tax_rate' => floatval($product->tax_rate),
                'tax_amount' => $product->tax_type === 'exclusive' ? ($itemSubtotal * floatval($product->tax_rate) / 100) : 0,
                'total' => $itemSubtotal,
            ];
        }

        // Compute total taxes
        $totalTax = collect($transactionItemsData)->sum('tax_amount');
        $shippingCost = floatval($request->shipping_cost);
        $grandTotal = $subtotal + $shippingCost + $totalTax - $discountAmount;

        // DB Transaction to store pending order
        $transaction = null;
        try {
            DB::beginTransaction();

            $transactionCode = Transaction::generateCode($mainBranch->id);

             $transaction = Transaction::create([
                'tenant_id' => $tenant->id,
                'branch_id' => $mainBranch->id,
                'user_id' => null, // Online order
                'member_id' => $member ? $member->id : null,
                'transaction_code' => $transactionCode,
                'type' => 'sale',
                'subtotal' => $subtotal,
                'discount_amount' => $discountAmount,
                'tax_amount' => $totalTax,
                'service_charge' => 0,
                'total' => $grandTotal,
                'paid_amount' => 0,
                'change_amount' => 0,
                'point_earned' => 0, // calculate on completion
                'point_redeemed' => $request->point_redeemed ?? 0,
                'status' => 'pending',
                'notes' => "Order Online - Kurir: " . strtoupper($request->shipping_courier) . " (" . $request->shipping_service . ")\n" .
                           "Alamat: " . $request->customer_address . ", " . $request->customer_city . "\n" .
                           "Penerima: " . $request->customer_name . " (" . $request->customer_phone . ")",
                'tracking_status' => 'pending',
                'tracking_logs' => json_encode([
                    [
                        'date' => now()->toDateTimeString(),
                        'status' => 'pending',
                        'note' => 'Pesanan berhasil dibuat, menunggu pembayaran.'
                    ]
                ], JSON_UNESCAPED_SLASHES),
            ]);

            foreach ($transactionItemsData as $item) {
                $item['transaction_id'] = $transaction->id;
                TransactionItem::create($item);
            }

            DB::commit();

            // Sync transaction to InKasir if connected
            try {
                \App\Services\InKasirSyncService::syncTransaction($transaction);
            } catch (\Exception $ex) {
                Log::warning('Outbound InKasir checkout sync failed: ' . $ex->getMessage());
            }

        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('Failed to create pending order: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Gagal membuat transaksi: ' . $e->getMessage()
            ], 500);
        }

        if ($request->input('payment_method') === 'bank_transfer') {
            return response()->json([
                'success' => true,
                'payment_method' => 'BANK_TRANSFER',
                'transaction' => $transaction->load('items')
            ]);
        }

        // Generate Duitku payment details from tenant settings (synced from InKasir)
        $tenantSettings = $tenant->settings;
        if (is_string($tenantSettings)) {
            $tenantSettings = json_decode($tenantSettings, true) ?? [];
        }
        if (!is_array($tenantSettings)) {
            $tenantSettings = [];
        }

        // ─── Duitku Payment: resolve credentials from tenant's own integration settings ───
        $merchantCode = trim(
            $tenantSettings['duitku_integration']['merchant_code'] ??
            $tenantSettings['payment_duitku_merchant_code'] ??
            $tenantSettings['duitku_merchant_code'] ?? ''
        );
        $apiKey = trim(
            $tenantSettings['duitku_integration']['api_key'] ??
            $tenantSettings['payment_duitku_api_key'] ??
            $tenantSettings['duitku_api_key'] ?? ''
        );

        $sandboxRaw = $tenantSettings['duitku_integration']['sandbox']
            ?? $tenantSettings['payment_duitku_sandbox']
            ?? $tenantSettings['duitku_sandbox']
            ?? true;
        $isSandbox = ($sandboxRaw === '1' || $sandboxRaw === 1 || $sandboxRaw === true || $sandboxRaw === 'true');

        // If credentials are empty, generate an interactive premium mock QRIS payment screen
        if (empty($merchantCode) || empty($apiKey)) {
            $mockPaymentUrl = url("/api/callback/duitku/mock-checkout?merchantOrderId={$transaction->transaction_code}&amount={$transaction->total}");
            return response()->json([
                'success' => true,
                'payment_method' => 'DUITKU_MOCK',
                'payment_url' => $mockPaymentUrl,
                'transaction' => $transaction->load('items')
            ]);
        }

        // Real Duitku API call
        try {
            $merchantOrderId = $transaction->transaction_code;
            $paymentAmount = intval($transaction->total);
            
            // Signature: MD5(merchantCode + merchantOrderId + paymentAmount + apiKey)
            $signature = md5($merchantCode . $merchantOrderId . $paymentAmount . $apiKey);

            $endpoint = $isSandbox 
                ? 'https://sandbox.duitku.com/webapi/api/merchant/v2/inquiry'
                : 'https://passport.duitku.com/webapi/api/merchant/v2/inquiry';

            $callbackUrl = route('api.callback.duitku');
            $returnUrl = $request->input('return_url', $request->header('referer') . '#/order-success?code=' . $merchantOrderId);

            $response = Http::post($endpoint, [
                'merchantCode' => $merchantCode,
                'paymentAmount' => $paymentAmount,
                'paymentMethod' => 'SP', // Default QRIS/ShopeePay Nobu generator or empty
                'merchantOrderId' => $merchantOrderId,
                'productDetails' => 'Pembayaran InMarketplace ' . $tenant->name . ' - ' . $merchantOrderId,
                'email' => $request->customer_email ?? 'customer@inmarketplace.com',
                'phoneNumber' => $request->customer_phone,
                'callbackUrl' => $callbackUrl,
                'returnUrl' => $returnUrl,
                'signature' => $signature,
            ]);

            if ($response->successful()) {
                $resData = $response->json();
                
                // Check Duitku error
                if (isset($resData['statusCode']) && $resData['statusCode'] !== '00') {
                    throw new \Exception('Duitku Response: ' . ($resData['statusMessage'] ?? 'Unknown Error'));
                }

                return response()->json([
                    'success' => true,
                    'payment_method' => 'DUITKU',
                    'payment_url' => $resData['paymentUrl'] ?? null,
                    'qr_string' => $resData['qrString'] ?? null,
                    'reference' => $resData['reference'] ?? null,
                    'transaction' => $transaction->load('items')
                ]);
            }

            throw new \Exception('Duitku API HTTP Status ' . $response->status() . ': ' . $response->body());

        } catch (\Exception $e) {
            Log::error('Duitku Payment generation failed, falling back to mock link: ' . $e->getMessage());
            
            // Fallback to local checkout helper mock page
            $mockPaymentUrl = url("/api/callback/duitku/mock-checkout?merchantOrderId={$transaction->transaction_code}&amount={$transaction->total}&error=" . urlencode($e->getMessage()));
            
            return response()->json([
                'success' => true,
                'payment_method' => 'DUITKU_FALLBACK_MOCK',
                'payment_url' => $mockPaymentUrl,
                'message' => 'Menggunakan pembayaran demo karena gangguan API Duitku.',
                'transaction' => $transaction->load('items')
            ]);
        }
    }

    /**
     * Dashboard Stats for Merchants
     */
    public function adminStats(Request $request)
    {
        $tenant = $this->resolveTenantAndModule($request);

        $totalOrders = Transaction::where('tenant_id', $tenant->id)
            ->where('notes', 'like', '%Order Online%')
            ->count();

        $completedOrders = Transaction::where('tenant_id', $tenant->id)
            ->where('notes', 'like', '%Order Online%')
            ->where('status', 'completed')
            ->count();

        $revenue = Transaction::where('tenant_id', $tenant->id)
            ->where('notes', 'like', '%Order Online%')
            ->where('status', 'completed')
            ->sum('total');

        $recentOrders = Transaction::where('tenant_id', $tenant->id)
            ->where('notes', 'like', '%Order Online%')
            ->latest()
            ->limit(10)
            ->get();

        // Query TikTok statistics
        $tiktokTotalOrders = Transaction::where('tenant_id', $tenant->id)
            ->where('transaction_code', 'like', 'TIKTOK-%')
            ->count();

        $tiktokCompletedOrders = Transaction::where('tenant_id', $tenant->id)
            ->where('transaction_code', 'like', 'TIKTOK-%')
            ->where('status', 'completed')
            ->count();

        $tiktokProcessingOrders = Transaction::where('tenant_id', $tenant->id)
            ->where('transaction_code', 'like', 'TIKTOK-%')
            ->where('status', 'processing')
            ->count();

        $tiktokPendingOrders = Transaction::where('tenant_id', $tenant->id)
            ->where('transaction_code', 'like', 'TIKTOK-%')
            ->where('status', 'pending')
            ->count();

        $tiktokRevenue = Transaction::where('tenant_id', $tenant->id)
            ->where('transaction_code', 'like', 'TIKTOK-%')
            ->where('status', 'completed')
            ->sum('total');

        $recentTiktokOrders = Transaction::where('tenant_id', $tenant->id)
            ->where('transaction_code', 'like', 'TIKTOK-%')
            ->latest()
            ->limit(10)
            ->get();

        return response()->json([
            'success' => true,
            'stats' => [
                'total_orders' => $totalOrders,
                'completed_orders' => $completedOrders,
                'revenue' => floatval($revenue),
            ],
            'tiktok_stats' => [
                'total_orders' => $tiktokTotalOrders,
                'completed_orders' => $tiktokCompletedOrders,
                'processing_orders' => $tiktokProcessingOrders,
                'pending_orders' => $tiktokPendingOrders,
                'revenue' => floatval($tiktokRevenue),
            ],
            'recent_orders' => $recentOrders,
            'recent_tiktok_orders' => $recentTiktokOrders
        ]);
    }

    /**
     * POST /api/internal/sync-settings
     * Sync tenant settings from InKasir backend.
     */
    public function syncSettings(Request $request)
    {
        $tenantId = $request->input('tenant_id');

        $tenant = Tenant::find($tenantId);
        if ($tenant) {
            $settings = $request->input('settings', $tenant->settings);
            if (is_string($settings)) {
                $settings = json_decode($settings, true) ?? [];
            }
            if (!is_array($settings)) {
                $settings = [];
            }
            $settings['is_inkasir_connected'] = true;

            $tenant->update([
                'name'     => $request->input('name', $tenant->name),
                'slug'     => $request->input('slug', $tenant->slug),
                'logo'     => $request->input('logo', $tenant->logo),
                'email'    => $request->input('email', $tenant->email),
                'phone'    => $request->input('phone', $tenant->phone),
                'address'  => $request->input('address', $tenant->address),
                'city'     => $request->input('city', $tenant->city),
                'province' => $request->input('province', $tenant->province),
                'settings' => $settings,
            ]);
            return response()->json(['success' => true, 'message' => 'Settings synced successfully.']);
        }

        return response()->json(['success' => false, 'message' => 'Tenant not found.'], 404);
    }

    /**
     * POST /api/internal/sync-module
     * Sync tenant module status from InKasir backend.
     */
    public function syncModule(Request $request)
    {
        $tenantId = $request->input('tenant_id');
        $moduleKey = $request->input('module_key');
        $tenantData = $request->input('tenant');

        if ($tenantData) {
            $settings = $tenantData['settings'] ?? [];
            if (is_string($settings)) {
                $settings = json_decode($settings, true) ?? [];
            }
            if (!is_array($settings)) {
                $settings = [];
            }
            $settings['is_inkasir_connected'] = true;

            $tenant = Tenant::updateOrCreate(
                ['id' => $tenantId],
                [
                    'name' => $tenantData['name'],
                    'slug' => $tenantData['slug'],
                    'logo' => $tenantData['logo'] ?? null,
                    'email' => $tenantData['email'] ?? null,
                    'phone' => $tenantData['phone'] ?? null,
                    'address' => $tenantData['address'] ?? null,
                    'city' => $tenantData['city'] ?? null,
                    'province' => $tenantData['province'] ?? null,
                    'postal_code' => $tenantData['postal_code'] ?? null,
                    'npwp' => $tenantData['npwp'] ?? null,
                    'status' => $tenantData['status'] ?? 'active',
                    'settings' => $settings,
                ]
            );

            // Ensure default main branch exists locally for the tenant
            Branch::updateOrCreate(
                ['tenant_id' => $tenant->id, 'is_main' => true],
                [
                    'name' => 'Cabang Utama',
                    'code' => 'MAIN-' . $tenant->id,
                    'is_active' => true,
                ]
            );
        } else {
            $tenant = Tenant::find($tenantId);
        }

        if (!$tenant) {
            return response()->json(['success' => false, 'message' => 'Tenant not found.'], 404);
        }

        \App\Models\TenantModule::updateOrCreate(
            [
                'tenant_id' => $tenantId,
                'module_key' => $moduleKey,
            ],
            [
                'status' => $request->input('status'),
                'expires_at' => $request->input('expires_at'),
                'billing_cycle' => $request->input('billing_cycle') ?? 'monthly',
                'amount' => $request->input('amount') ?? 0,
                'final_amount' => $request->input('final_amount') ?? 0,
                'payment_status' => $request->input('payment_status') ?? 'unpaid',
                'payment_ref' => $request->input('payment_ref'),
                'payment_channel' => $request->input('payment_channel'),
                'payment_data' => $request->input('payment_data'),
                'paid_at' => $request->input('paid_at'),
            ]
        );

        return response()->json(['success' => true, 'message' => 'Module synced successfully.']);
    }

    /**
     * POST /api/admin/inmarketplace/save-settings
     * Save storefront customizer (branding) settings locally for standalone users.
     */
    public function saveSettingsLocal(Request $request)
    {
        $tenant = $this->resolveTenantAndModule($request);
        
        $request->validate([
            'inmarketplace' => 'required|array',
        ]);
        
        $settings = $tenant->settings;
        if (is_string($settings)) {
            $settings = json_decode($settings, true) ?? [];
        }
        if (!is_array($settings)) {
            $settings = [];
        }
        
        $settings['inmarketplace'] = $request->input('inmarketplace');
        $tenant->settings = $settings;
        $tenant->save();

        // Push settings update back to InKasir backend
        try {
            $inkasirUrl = env('INKASIR_API_URL') ?? 'https://backend.inkasir.com';
            \Illuminate\Support\Facades\Http::timeout(3)->post(rtrim($inkasirUrl, '/') . '/api/internal/sync-settings', [
                'tenant_id' => $tenant->id,
                'settings'  => $tenant->settings,
            ]);
        } catch (\Exception $e) {
            \Illuminate\Support\Facades\Log::error("Failed to sync settings back to InKasir: " . $e->getMessage());
        }
        
        return response()->json([
            'success' => true,
            'message' => 'Tema & Branding toko berhasil disimpan secara lokal dan disinkronkan.',
            'settings' => $tenant->settings
        ]);
    }

    /**
     * GET /api/public/plans
     * Fetch active subscription plans for landing page.
     */
    public function getPublicPlans(Request $request)
    {
        $plans = \App\Models\SubscriptionPlan::where('is_active', true)
            ->orderBy('sort_order', 'asc')
            ->get();
        return response()->json($plans);
    }

    /**
     * GET /api/products/{id}
     * Get single product details with live stock
     */
    public function productDetail(Request $request, $id)
    {
        $tenant = $this->resolvePublicTenant($request);
        $mainBranch = $tenant->mainBranch;
        $branchId = $mainBranch ? $mainBranch->id : null;

        $product = Product::with(['category', 'variants'])
            ->where('tenant_id', $tenant->id)
            ->findOrFail($id);

        // Attach live stock
        $product->stock = $branchId ? $product->getStockForBranch($branchId) : 0;
        $product->variant_stocks = $branchId ? $product->getVariantStocksForBranch($branchId) : [];

        return response()->json([
            'success' => true,
            'product' => $product
        ]);
    }

    /**
     * GET /api/admin/page-builder
     * Fetch page sections and theme config for the Store Builder
     */
    public function getPageConfig(Request $request)
    {
        $tenant = $this->resolveTenantAndModule($request);
        $page = $request->query('page', 'home');

        $settings = $tenant->settings;
        if (is_string($settings)) {
            $settings = json_decode($settings, true) ?? [];
        }
        if (!is_array($settings)) {
            $settings = [];
        }

        $pageBuilder = $settings['page_builder'] ?? [];

        // Fetch sections for the specific page
        $pageSections = null;
        if (isset($pageBuilder['pages'][$page]['page_sections'])) {
            $pageSections = $pageBuilder['pages'][$page]['page_sections'];
        } else if ($page === 'home' && isset($pageBuilder['page_sections'])) {
            // Backward compatibility
            $pageSections = $pageBuilder['page_sections'];
        }

        $defaultTheme = [
            'primary_color'    => '#6366f1',
            'secondary_color'  => '#818cf8',
            'button_color'     => '#6366f1',
            'header_color'     => '#0f172a',
            'footer_color'     => '#0b0f19',
            'bg_color'         => '#0b0f19',
            'text_color'       => '#f1f5f9',
            'border_radius'    => 'rounded',   // sharp | rounded | pill
            'font_family'      => 'Outfit',
            'font_size'        => 'md',        // sm | md | lg
            'shadow_style'     => 'soft',      // none | soft | strong
            'dark_mode'        => true,
        ];

        // Default configurations if page sections are not yet saved
        if (!$pageSections) {
            if ($page === 'product_detail') {
                $pageSections = [
                    [
                        'id'    => 'sec_detail_default',
                        'type'  => 'product_detail_view',
                        'order' => 0,
                        'props' => [],
                    ],
                    [
                        'id'    => 'sec_related_default',
                        'type'  => 'product_grid',
                        'order' => 1,
                        'props' => [
                            'title'       => 'Produk Rekomendasi',
                            'limit'       => 4,
                            'columns'     => 4,
                            'show_price'  => true,
                            'show_stock'  => false,
                        ],
                    ],
                ];
            } else if ($page === 'product_list') {
                $pageSections = [
                    [
                        'id'    => 'sec_list_banner',
                        'type'  => 'promo_banner',
                        'order' => 0,
                        'props' => [
                            'title' => 'Katalog Produk Kami',
                            'subtitle' => 'Temukan produk unggulan dan penawaran terbaik kami di sini.',
                            'bg_color' => '#6366f1',
                            'text_align' => 'center',
                        ],
                    ],
                    [
                        'id'    => 'sec_list_default',
                        'type'  => 'product_list_view',
                        'order' => 1,
                        'props' => [],
                    ],
                ];
            } else {
                // Home page defaults
                $pageSections = [
                    [
                        'id'    => 'section_hero_default',
                        'type'  => 'hero_banner',
                        'order' => 0,
                        'props' => [
                            'title'          => $tenant->name,
                            'subtitle'       => 'Temukan produk terbaik kami.',
                            'button_text'    => 'Belanja Sekarang',
                            'button_url'     => '#/products',
                            'bg_image'       => '',
                            'overlay_color'  => '#0b0f19',
                            'overlay_opacity'=> 0.5,
                            'text_align'     => 'left',
                        ],
                    ],
                    [
                        'id'    => 'section_products_default',
                        'type'  => 'product_grid',
                        'order' => 1,
                        'props' => [
                            'title'       => 'Produk Unggulan',
                            'category_id' => null,
                            'limit'       => 8,
                            'columns'     => 4,
                            'show_price'  => true,
                            'show_stock'  => false,
                        ],
                    ],
                ];
            }
        }

        return response()->json([
            'success'       => true,
            'is_configured' => isset($pageBuilder['pages'][$page]['page_sections']) || ($page === 'home' && isset($pageBuilder['page_sections'])),
            'theme_config'  => array_merge($defaultTheme, $pageBuilder['theme_config'] ?? []),
            'page_sections' => $pageSections,
            'media_library' => $pageBuilder['media_library'] ?? [],
            'logo_url'      => $tenant->logo ? asset('storage/' . $tenant->logo) : 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=200',
        ]);
    }

    /**
     * POST /api/admin/page-builder/save
     * Save page sections and theme config from Store Builder
     */
    public function savePageConfig(Request $request)
    {
        $tenant = $this->resolveTenantAndModule($request);

        $request->validate([
            'page_sections' => 'nullable|array',
            'theme_config'  => 'nullable|array',
            'page'          => 'nullable|string',
        ]);

        $page = $request->input('page', 'home');

        $settings = $tenant->settings;
        if (is_string($settings)) {
            $settings = json_decode($settings, true) ?? [];
        }
        if (!is_array($settings)) {
            $settings = [];
        }

        if (!isset($settings['page_builder'])) {
            $settings['page_builder'] = [];
        }

        if ($request->has('theme_config')) {
            $settings['page_builder']['theme_config'] = $request->input('theme_config');
        }

        if ($request->has('page_sections')) {
            if (!isset($settings['page_builder']['pages'])) {
                $settings['page_builder']['pages'] = [];
            }
            if (!isset($settings['page_builder']['pages'][$page])) {
                $settings['page_builder']['pages'][$page] = [];
            }
            $settings['page_builder']['pages'][$page]['page_sections'] = $request->input('page_sections');

            // Save home to root page_sections for backward compatibility
            if ($page === 'home') {
                $settings['page_builder']['page_sections'] = $request->input('page_sections');
            }
        }

        if (!isset($settings['inmarketplace'])) {
            $settings['inmarketplace'] = [];
        }
        $settings['inmarketplace']['theme_style'] = 'custom_builder';

        $tenant->settings = $settings;
        $tenant->save();

        // Sync to InKasir
        try {
            $inkasirUrl = env('INKASIR_API_URL') ?? 'https://backend.inkasir.com';
            \Illuminate\Support\Facades\Http::timeout(3)->post(rtrim($inkasirUrl, '/') . '/api/internal/sync-settings', [
                'tenant_id' => $tenant->id,
                'settings'  => $tenant->settings,
            ]);
        } catch (\Exception $e) {
            \Illuminate\Support\Facades\Log::warning("Failed to sync page builder to InKasir: " . $e->getMessage());
        }

        return response()->json([
            'success' => true,
            'message' => 'Konfigurasi Store Builder berhasil disimpan.',
        ]);
    }

    /**
     * POST /api/admin/media/upload
     * Upload an asset image to the media library
     */
    public function uploadMedia(Request $request)
    {
        $tenant = $this->resolveTenantAndModule($request);

        $request->validate([
            'file' => 'required|file|mimes:jpg,jpeg,png,webp,gif,svg|max:5120',
        ]);

        $file = $request->file('file');
        $path = $file->store("media/{$tenant->slug}", 'public');
        $url  = \Illuminate\Support\Facades\Storage::url($path);

        // Append to media library in settings
        $settings = $tenant->settings;
        if (is_string($settings)) {
            $settings = json_decode($settings, true) ?? [];
        }
        if (!is_array($settings)) {
            $settings = [];
        }

        if (!isset($settings['page_builder']['media_library'])) {
            $settings['page_builder']['media_library'] = [];
        }

        $mediaItem = [
            'id'         => \Illuminate\Support\Str::uuid(),
            'name'       => $file->getClientOriginalName(),
            'url'        => $url,
            'path'       => $path,
            'size'       => $file->getSize(),
            'mime'       => $file->getMimeType(),
            'created_at' => now()->toISOString(),
        ];

        $settings['page_builder']['media_library'][] = $mediaItem;
        $tenant->settings = $settings;
        $tenant->save();

        return response()->json([
            'success' => true,
            'message' => 'Gambar berhasil diupload.',
            'media'   => $mediaItem,
        ]);
    }

    /**
     * GET /api/admin/media
     * List all media library items for the tenant
     */
    public function listMedia(Request $request)
    {
        $tenant = $this->resolveTenantAndModule($request);

        $settings = $tenant->settings;
        if (is_string($settings)) {
            $settings = json_decode($settings, true) ?? [];
        }
        if (!is_array($settings)) {
            $settings = [];
        }

        $media = $settings['page_builder']['media_library'] ?? [];

        return response()->json([
            'success' => true,
            'media'   => array_reverse($media), // newest first
        ]);
    }

    /**
     * POST /api/admin/sync-from-inkasir
     * Trigger bulk product pull from InKasir POS backend to InMarketplace
     */
    public function syncFromInKasir(Request $request)
    {
        $tenant = $this->resolveTenantAndModule($request);

        $inkasirUrl = env('INKASIR_API_URL', 'https://backend.inkasir.com');

        try {
            $response = Http::timeout(25)->get(rtrim($inkasirUrl, '/') . '/api/public/pull-all-products', [
                'tenant_slug' => $tenant->slug
            ]);

            if ($response->successful()) {
                $resData = $response->json();
                $productsData = $resData['products'] ?? [];
                
                $syncedCount = 0;
                foreach ($productsData as $productPayload) {
                    \App\Services\InKasirSyncService::localSyncProduct($tenant, $productPayload);
                    $syncedCount++;
                }

                return response()->json([
                    'success' => true,
                    'message' => "Berhasil menyinkronkan {$syncedCount} produk dari InKasir.",
                    'synced_count' => $syncedCount
                ]);
            }

            return response()->json([
                'success' => false,
                'message' => 'Gagal mengambil data produk dari InKasir. Status: ' . $response->status()
            ], 500);

        } catch (\Exception $e) {
            Log::error('syncFromInKasir failed: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Koneksi ke InKasir gagal: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Get orders list for logged-in member
     */
    public function memberOrders(Request $request)
    {
        $member = $request->input('member');
        if (!$member) {
            return response()->json([
                'success' => false,
                'message' => 'Member unauthenticated.'
            ], 401);
        }
        
        $orders = \App\Models\Transaction::where('member_id', $member->id)
            ->with(['items', 'tenant'])
            ->orderBy('created_at', 'desc')
            ->get();
            
        return response()->json([
            'success' => true,
            'orders' => $orders
        ]);
    }

    /**
     * Get order details & tracking history for a specific order
     */
    public function memberOrderTracking(Request $request, $transactionCode)
    {
        $member = $request->input('member');
        if (!$member) {
            return response()->json([
                'success' => false,
                'message' => 'Member unauthenticated.'
            ], 401);
        }
        
        $transaction = \App\Models\Transaction::where('member_id', $member->id)
            ->where('transaction_code', $transactionCode)
            ->with(['items', 'tenant'])
            ->firstOrFail();
            
        return response()->json([
            'success' => true,
            'transaction' => $transaction
        ]);
    }

    /**
     * Update tracking status and append logs for an order (manual update by Merchant)
     */
    public function updateOrderTracking(Request $request, $id)
    {
        $tenant = $this->resolveTenantAndModule($request);
        
        $request->validate([
            'tracking_status' => 'required|string|in:pending,diproses,dikirim,selesai,dibatalkan',
            'note' => 'required|string|max:500',
        ]);
        
        $transaction = \App\Models\Transaction::where('tenant_id', $tenant->id)->findOrFail($id);
        
        $logs = [];
        if ($transaction->tracking_logs) {
            $logs = json_decode($transaction->tracking_logs, true);
            if (!is_array($logs)) {
                $logs = [];
            }
        }
        
        $logs[] = [
            'date' => now()->toDateTimeString(),
            'status' => $request->tracking_status,
            'note' => $request->note,
        ];
        
        $statusMap = [
            'pending' => 'pending',
            'diproses' => 'processing',
            'dikirim' => 'processing',
            'selesai' => 'completed',
            'dibatalkan' => 'cancelled'
        ];
        
        $overallStatus = $statusMap[$request->tracking_status] ?? 'processing';
        
        $transaction->update([
            'tracking_status' => $request->tracking_status,
            'tracking_logs' => json_encode($logs, JSON_UNESCAPED_SLASHES),
            'status' => $overallStatus
        ]);
        
        return response()->json([
            'success' => true,
            'message' => 'Status tracking pesanan berhasil diperbarui.',
            'transaction' => $transaction->load('items')
        ]);
    }
}


