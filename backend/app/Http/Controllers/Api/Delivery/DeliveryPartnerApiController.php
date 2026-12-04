<?php

namespace App\Http\Controllers\Api\Delivery;

use App\Http\Controllers\Controller;
use App\Models\Tenant;
use App\Models\Product;
use App\Models\Category;
use App\Models\Transaction;
use App\Models\TransactionItem;
use App\Models\TransactionPayment;
use App\Models\AppNotification;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class DeliveryPartnerApiController extends Controller
{
    /**
     * Info & status gateway integrasi Boy-Delivery <-> InKasir
     * GET /api/v1/delivery
     */
    public function index()
    {
        return response()->json([
            'status' => 'success',
            'service' => 'InKasir Delivery Partner API Gateway',
            'version' => 'v1.0.0',
            'integration' => 'Boy-Delivery <-> InKasir POS',
            'endpoints' => [
                'merchants' => [
                    'method' => 'GET',
                    'path' => '/api/v1/delivery/merchants',
                    'desc' => 'Daftar merchant resto/toko FnB aktif (mendukung parameter ?lat=&lng=&radius_km=)',
                ],
                'merchant_menu' => [
                    'method' => 'GET',
                    'path' => '/api/v1/delivery/merchants/{id}/menu',
                    'desc' => 'Daftar kategori, menu, varian produk, dan stok restoran',
                ],
                'create_order' => [
                    'method' => 'POST',
                    'path' => '/api/v1/delivery/orders',
                    'desc' => 'Kirim order baru dari aplikasi delivery ke kasir POS InKasir',
                ],
                'check_order_status' => [
                    'method' => 'GET',
                    'path' => '/api/v1/delivery/orders/{orderNumber}/status',
                    'desc' => 'Cek status pesanan terkini (pending, confirmed, cooking, ready, delivering, completed, cancelled)',
                ],
            ]
        ]);
    }

    /**
     * 1. Ambil daftar merchant/resto makanan aktif
     * GET /api/v1/delivery/merchants?lat=-6.2088&lng=106.8456&radius_km=10
     */
    public function listMerchants(Request $request)
    {
        $lat = $request->query('lat');
        $lng = $request->query('lng');
        $radiusKm = (float) ($request->query('radius_km', 15));

        $query = Tenant::where('status', 'active')
            ->where('is_food_delivery', true)
            ->with(['branches' => function ($q) {
                $q->where('is_active', true);
            }]);

        $merchants = $query->get()->map(function ($tenant) use ($lat, $lng) {
            $mainBranch = $tenant->main_branch ?? $tenant->branches->first();
            
            $merchantLat = $tenant->latitude ?? $mainBranch?->latitude;
            $merchantLng = $tenant->longitude ?? $mainBranch?->longitude;

            $distanceKm = null;
            if ($lat && $lng && $merchantLat && $merchantLng) {
                // Haversine formula
                $earthRadius = 6371;
                $dLat = deg2rad($merchantLat - $lat);
                $dLng = deg2rad($merchantLng - $lng);
                $a = sin($dLat / 2) * sin($dLat / 2) +
                     cos(deg2rad($lat)) * cos(deg2rad($merchantLat)) *
                     sin($dLng / 2) * sin($dLng / 2);
                $c = 2 * atan2(sqrt($a), sqrt(1 - $a));
                $distanceKm = round($earthRadius * $c, 2);
            }

            return [
                'merchant_id'    => $tenant->id,
                'name'           => $tenant->name,
                'slug'           => $tenant->slug,
                'logo_url'       => $tenant->logo ? url('storage/' . $tenant->logo) : null,
                'address'        => $tenant->address ?? $mainBranch?->address,
                'phone'          => $tenant->phone ?? $mainBranch?->phone,
                'city'           => $tenant->city,
                'latitude'       => $merchantLat ? (float) $merchantLat : null,
                'longitude'      => $merchantLng ? (float) $merchantLng : null,
                'distance_km'    => $distanceKm,
                'is_open'        => true,
                'rating'         => 4.8,
            ];
        });

        // Filter radius jika lat/lng diberikan
        if ($lat && $lng) {
            $merchants = $merchants->filter(function ($m) use ($radiusKm) {
                return is_null($m['distance_km']) || $m['distance_km'] <= $radiusKm;
            })->sortBy('distance_km')->values();
        }

        return response()->json([
            'status'  => 'success',
            'total'   => $merchants->count(),
            'data'    => $merchants,
        ]);
    }

    /**
     * 2. Ambil katalog menu makanan dari resto tertentu
     * GET /api/v1/delivery/merchants/{merchantId}/menu
     */
    public function getMerchantMenu(Request $request, $merchantId)
    {
        $tenant = Tenant::where('id', $merchantId)
            ->where('status', 'active')
            ->first();

        if (!$tenant) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Restoran tidak ditemukan atau sedang tidak aktif.',
            ], 404);
        }

        $categories = Category::where('tenant_id', $tenant->id)
            ->with(['products' => function ($q) {
                $q->where('is_active', true)
                  ->with(['variants', 'stocks']);
            }])
            ->get();

        $formattedCategories = $categories->map(function ($cat) {
            return [
                'id'    => $cat->id,
                'name'  => $cat->name,
                'items' => $cat->products->map(function ($p) {
                    $stockQty = (!$p->track_stock || $p->allow_negative_stock || $p->is_service)
                        ? 999
                        : (int) $p->stocks->sum('quantity');

                    return [
                        'product_id'   => $p->id,
                        'name'         => $p->name,
                        'description'  => $p->description,
                        'price'        => (float) $p->sell_price,
                        'image_url'    => $p->image ? url('storage/' . $p->image) : null,
                        'is_available' => (bool) $p->is_active && ($stockQty > 0),
                        'stock'        => $stockQty,
                        'track_stock'  => (bool) $p->track_stock,
                        'variants'     => $p->variants->map(function ($v) use ($p) {
                            $varStock = (!$p->track_stock || $p->allow_negative_stock)
                                ? 999
                                : (int) $p->stocks->where('variant_id', $v->id)->sum('quantity');
                            return [
                                'id'          => $v->id,
                                'name'        => $v->name,
                                'extra_price' => (float) ($v->price_difference ?? 0),
                                'stock'       => $varStock,
                            ];
                        }),
                    ];
                }),
            ];
        });

        return response()->json([
            'status'   => 'success',
            'merchant' => [
                'merchant_id' => $tenant->id,
                'name'        => $tenant->name,
                'address'     => $tenant->address,
            ],
            'categories' => $formattedCategories,
        ]);
    }

    /**
     * 3. Customer Delivery Checkout (Kirim Order Masuk ke InKasir)
     * POST /api/v1/delivery/orders
     */
    public function createOrder(Request $request)
    {
        $request->validate([
            'merchant_id'           => 'required|exists:tenants,id',
            'delivery_order_number' => 'required|string',
            'customer.name'         => 'required|string',
            'customer.phone'        => 'required|string',
            'items'                 => 'required|array|min:1',
            'items.*.product_id'    => 'required|exists:products,id',
            'items.*.quantity'      => 'required|numeric|min:1',
            'items.*.price'         => 'required|numeric|min:0',
            'financial_summary'     => 'required|array',
        ]);

        $tenant = Tenant::findOrFail($request->merchant_id);
        $mainBranch = $tenant->main_branch ?? $tenant->branches()->where('is_active', true)->first();

        if (!$mainBranch) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Outlet cabang restoran belum siap menerima pesanan.',
            ], 422);
        }

        return DB::transaction(function () use ($request, $tenant, $mainBranch) {
            $customer = $request->input('customer', []);
            $driver   = $request->input('driver', []);
            $finance  = $request->input('financial_summary', []);
            $items    = $request->input('items', []);

            $foodSubtotal = (float) ($finance['food_subtotal'] ?? 0);
            $commissionRate = (float) ($tenant->delivery_commission_rate ?? 10.00);
            $commissionAmount = $foodSubtotal * ($commissionRate / 100);
            $netAmount = $foodSubtotal - $commissionAmount;

            $trxCode = Transaction::generateCode($mainBranch->id);

            $firstUser = $tenant->users()->first();
            $userId = $firstUser?->id;

            // Buat transaksi POS
            $transaction = Transaction::create([
                'tenant_id'                  => $tenant->id,
                'branch_id'                  => $mainBranch->id,
                'user_id'                    => $userId, // Fallback to tenant owner/admin
                'transaction_code'           => $trxCode,
                'type'                       => 'sale',
                'order_type'                 => 'delivery_online',
                'subtotal'                   => $foodSubtotal,
                'discount_amount'            => 0,
                'tax_amount'                 => 0,
                'service_charge'             => $commissionAmount,
                'total'                      => $foodSubtotal,
                'paid_amount'                => $foodSubtotal,
                'change_amount'              => 0,
                'status'                     => 'completed',
                'delivery_order_number'      => $request->delivery_order_number,
                'delivery_customer_name'     => $customer['name'] ?? 'Pelanggan Delivery',
                'delivery_customer_phone'    => $customer['phone'] ?? null,
                'delivery_customer_address'  => $customer['address'] ?? null,
                'delivery_driver_name'       => $driver['name'] ?? null,
                'delivery_driver_phone'      => $driver['phone'] ?? null,
                'delivery_fee'               => (float) ($finance['delivery_fee'] ?? 0),
                'delivery_commission_amount' => $commissionAmount,
                'delivery_net_amount'        => $netAmount,
                'delivery_status'            => 'pending',
                'notes'                      => 'Pesanan Online: ' . ($customer['notes'] ?? '-'),
            ]);

            // Simpan item transaksi
            foreach ($items as $item) {
                $product = Product::find($item['product_id']);
                TransactionItem::create([
                    'transaction_id'  => $transaction->id,
                    'product_id'      => $item['product_id'],
                    'product_name'    => $product ? $product->name : 'Produk',
                    'sku'             => $product?->sku ?? '-',
                    'quantity'        => $item['quantity'],
                    'base_price'      => $product?->buy_price ?? 0,
                    'unit_price'      => $item['price'],
                    'discount_amount' => 0,
                    'subtotal'        => $item['price'] * $item['quantity'],
                    'total'           => $item['price'] * $item['quantity'],
                ]);
            }

            // Simpan data pembayaran non-tunai delivery
            TransactionPayment::create([
                'transaction_id' => $transaction->id,
                'method'         => 'DELIVERY_ONLINE',
                'amount'         => $foodSubtotal,
                'reference'      => $request->delivery_order_number,
            ]);

            // Kirim notifikasi ke kasir toko
            try {
                AppNotification::create([
                    'tenant_id' => $tenant->id,
                    'title'     => '🛵 Orderan Delivery Baru Masuk!',
                    'message'   => 'Order ' . $request->delivery_order_number . ' dari ' . ($customer['name'] ?? 'Customer') . ' sebesar Rp ' . number_format($foodSubtotal, 0, ',', '.'),
                    'type'      => 'delivery_order',
                    'data'      => [
                        'transaction_id'        => $transaction->id,
                        'delivery_order_number' => $request->delivery_order_number,
                    ],
                ]);

                // Kirim FCM Push Notification ke perangkat kasir/owner toko
                $usersWithFcm = $tenant->users()->whereNotNull('fcm_token')->get();
                if ($usersWithFcm->isNotEmpty()) {
                    $firebase = app(\App\Services\FirebaseService::class);
                    foreach ($usersWithFcm as $u) {
                        try {
                            $firebase->sendNotification(
                                $u->fcm_token,
                                '🛵 Orderan Delivery Baru Masuk!',
                                'Order ' . $request->delivery_order_number . ' dari ' . ($customer['name'] ?? 'Customer') . ' (Rp ' . number_format($foodSubtotal, 0, ',', '.') . ')',
                                [
                                    'type'                  => 'delivery_order',
                                    'transaction_id'        => (string) $transaction->id,
                                    'delivery_order_number' => (string) $request->delivery_order_number,
                                ]
                            );
                        } catch (\Exception $fe) {
                            Log::warning('FCM send failed for user ' . $u->id . ': ' . $fe->getMessage());
                        }
                    }
                }
            } catch (\Exception $e) {
                Log::warning('Failed saving app notification: ' . $e->getMessage());
            }

            return response()->json([
                'status'  => 'success',
                'message' => 'Pesanan berhasil masuk ke sistem InKasir.',
                'data'    => [
                    'inkasir_transaction_code'    => $trxCode,
                    'delivery_order_number'       => $request->delivery_order_number,
                    'order_status'                => 'PENDING_CONFIRMATION',
                    'estimated_prep_time_minutes' => 15,
                ],
            ], 201);
        });
    }

    /**
     * 4. Cek status realtime pesanan delivery
     * GET /api/v1/delivery/orders/{orderNumber}/status
     */
    public function checkOrderStatus($orderNumber)
    {
        $transaction = Transaction::where('delivery_order_number', $orderNumber)->first();

        if (!$transaction) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Pesanan tidak ditemukan.',
            ], 404);
        }

        return response()->json([
            'status' => 'success',
            'data'   => [
                'delivery_order_number'    => $transaction->delivery_order_number,
                'inkasir_transaction_code' => $transaction->transaction_code,
                'delivery_status'          => $transaction->delivery_status,
                'updated_at'               => $transaction->updated_at->toISOString(),
            ],
        ]);
    }

    /**
     * 5. Update Status oleh Kasir / Admin InKasir
     * POST /api/admin/delivery/orders/{id}/update-status
     */
    public function updateDeliveryStatus(Request $request, $id)
    {
        $request->validate([
            'status' => 'required|in:pending,preparing,ready_for_pickup,completed,rejected',
        ]);

        $transaction = Transaction::findOrFail($id);
        $transaction->update([
            'delivery_status' => $request->status,
        ]);

        // Kirim Webhook ke Aplikasi Delivery jika ada webhook_url terdaftar
        $tenant = $transaction->tenant;
        if ($tenant && $tenant->delivery_webhook_url) {
            try {
                Http::timeout(5)->post($tenant->delivery_webhook_url, [
                    'delivery_order_number'    => $transaction->delivery_order_number,
                    'inkasir_transaction_code' => $transaction->transaction_code,
                    'status'                   => strtoupper($request->status),
                    'timestamp'                => now()->toISOString(),
                ]);
            } catch (\Exception $e) {
                Log::error('Delivery webhook failed: ' . $e->getMessage());
            }
        }

        return response()->json([
            'status'  => 'success',
            'message' => 'Status pesanan delivery berhasil diperbarui.',
            'data'    => [
                'id'              => $transaction->id,
                'delivery_status' => $transaction->delivery_status,
            ],
        ]);
    }

    /**
     * 6. List Pesanan Delivery Aktif/Pending untuk Kasir InKasir
     * GET /api/admin/delivery/orders/pending
     */
    public function getPendingOrders(Request $request)
    {
        $user = $request->user();
        if (!$user || !$user->tenant_id) {
            return response()->json(['status' => 'error', 'message' => 'Unauthorized'], 401);
        }

        $orders = Transaction::where('tenant_id', $user->tenant_id)
            ->where('order_type', 'delivery_online')
            ->whereIn('delivery_status', ['pending', 'preparing', 'ready_for_pickup'])
            ->with(['items.product', 'branch:id,name'])
            ->orderBy('id', 'desc')
            ->take(20)
            ->get();

        return response()->json([
            'status' => 'success',
            'total'  => $orders->count(),
            'data'   => $orders,
        ]);
    }
}
