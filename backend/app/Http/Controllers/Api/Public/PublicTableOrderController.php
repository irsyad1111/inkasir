<?php

namespace App\Http\Controllers\Api\Public;

use App\Http\Controllers\Controller;
use App\Models\RestaurantTable;
use App\Models\Product;
use App\Models\Category;
use App\Models\User;
use App\Models\Transaction;
use App\Services\PosService;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class PublicTableOrderController extends Controller
{
    protected $posService;

    public function __construct(PosService $posService)
    {
        $this->posService = $posService;
    }

    public function info(Request $request)
    {
        $request->validate([
            'token' => 'required|string|max:100',
        ]);

        $table = RestaurantTable::where('qrcode_token', $request->token)
            ->with(['branch', 'tenant'])
            ->first();

        if (!$table) {
            return response()->json(['message' => 'Meja tidak ditemukan atau token tidak valid.'], 404);
        }

        $tenant = $table->tenant;
        $sub = $tenant->activeSubscription()->with('plan')->first();
        if (!$sub || !$sub->plan || !$sub->plan->has_fnb_features) {
            return response()->json(['message' => 'Layanan pemesanan mandiri tidak aktif untuk toko ini.'], 403);
        }

        return response()->json([
            'success' => true,
            'data' => [
                'table_id' => $table->id,
                'table_name' => $table->name,
                'branch_id' => $table->branch_id,
                'branch_name' => $table->branch->name ?? 'Pusat',
                'tenant_name' => $tenant->name,
                'tenant_logo' => $tenant->logo ? \Illuminate\Support\Facades\Storage::disk('public')->url($tenant->logo) : null,
                'settings' => $tenant->settings ?? [],
            ]
        ]);
    }

    public function menu(Request $request)
    {
        $request->validate([
            'token' => 'required|string|max:100',
        ]);

        $table = RestaurantTable::where('qrcode_token', $request->token)->first();

        if (!$table) {
            return response()->json(['message' => 'Meja tidak ditemukan.'], 404);
        }

        $tenantId = $table->tenant_id;
        $branchId = $table->branch_id;

        $categories = Category::where('tenant_id', $tenantId)
            ->where('is_active', true)
            ->orderByRaw('CASE WHEN sort_order = 0 OR sort_order IS NULL THEN 999999 ELSE sort_order END ASC')
            ->orderBy('name', 'asc')
            ->get();
        $products = Product::where('tenant_id', $tenantId)
            ->where('is_active', true)
            ->with(['variants' => function($q) {
                $q->where('is_active', true);
            }])
            ->get();

        foreach ($products as $p) {
            if ($branchId) {
                $p->stock_quantity = $p->getStockForBranch($branchId);
            } else {
                $p->stock_quantity = 9999;
            }
        }

        return response()->json([
            'success' => true,
            'data' => [
                'categories' => $categories,
                'products' => $products
            ]
        ]);
    }

    public function checkout(Request $request)
    {
        $request->validate([
            'token' => 'required|string|max:100',
            'customer_name' => 'required|string|max:100',
            'payment_method' => 'required|string|in:cashier,qris',
            'items' => 'required|array|min:1',
            'items.*.product_id' => 'required|integer|exists:products,id',
            'items.*.variant_id' => 'nullable|integer|exists:product_variants,id',
            'items.*.quantity' => 'required|integer|min:1',
            'items.*.notes' => 'nullable|string|max:255',
        ]);

        $table = RestaurantTable::where('qrcode_token', $request->token)->first();

        if (!$table) {
            return response()->json(['message' => 'Meja tidak ditemukan.'], 404);
        }

        $tenantId = $table->tenant_id;
        $branchId = $table->branch_id;

        $userId = User::where('tenant_id', $tenantId)->first()->id ?? null;
        if (!$userId) {
            return response()->json(['message' => 'Konfigurasi kasir tidak valid.'], 422);
        }

        $transactionItems = [];
        foreach ($request->items as $i) {
            $product = Product::where('tenant_id', $tenantId)->findOrFail($i['product_id']);
            $price = (float) $product->sell_price;
            
            if (!empty($i['variant_id'])) {
                $variant = $product->variants()->findOrFail($i['variant_id']);
                $price += (float) $variant->additional_price;
            }

            $transactionItems[] = [
                'product_id' => $product->id,
                'variant_id' => $i['variant_id'] ?? null,
                'quantity' => $i['quantity'],
                'unit_price' => $price,
                'discount_amount' => 0,
                'notes' => $i['notes'] ?? null,
            ];
        }

        $totalSubtotal = collect($transactionItems)->sum(fn($i) => $i['unit_price'] * $i['quantity']);

        $lastQueue = Transaction::whereDate('created_at', today())
            ->where('branch_id', $branchId)
            ->whereNotNull('queue_number')
            ->max('queue_number') ?? 0;
        $queueNumber = $lastQueue + 1;

        $paymentMethod = 'cash';
        $settings = $tenant->settings ?? [];
        if ($request->payment_method === 'qris') {
            if (!empty($settings['payment_qris_manual_active']) && $settings['payment_qris_manual_active']) {
                $paymentMethod = 'qris_manual';
            } else {
                $paymentMethod = 'qris_shared';
            }
        }

        $txData = [
            'items' => $transactionItems,
            'status' => 'pending',
            'order_type' => 'dine_in',
            'table_number' => $table->name,
            'queue_number' => $queueNumber,
            'notes' => 'Self-Order: ' . $request->customer_name,
            'payments' => [
                [
                    'method' => $paymentMethod,
                    'amount' => $totalSubtotal,
                ]
            ],
            'paid_amount' => 0,
            'change_amount' => 0,
        ];

        $transaction = $this->posService->processTransaction($txData, $userId, $branchId, $tenantId);
        $table->update(['status' => 'occupied']);

        $paymentUrl = null;
        $qrisType = 'shared';
        $qrisImage = null;

        if ($request->payment_method === 'qris') {
            if ($paymentMethod === 'qris_manual') {
                $qrisType = 'manual';
                $qrisImage = $settings['payment_qris_manual_image'] ?? null;
            } else {
                $paymentUrl = url("/payment/simulate?amount={$totalSubtotal}&ref={$transaction->transaction_code}");
            }
        }

        return response()->json([
            'success' => true,
            'message' => 'Pesanan berhasil dikirim. Silakan tunggu atau lakukan pembayaran.',
            'data' => [
                'transaction_id' => $transaction->id,
                'transaction_code' => $transaction->transaction_code,
                'queue_number' => $queueNumber,
                'table_name' => $table->name,
                'total' => $totalSubtotal,
                'payment_method' => $request->payment_method,
                'payment_url' => $paymentUrl,
                'qris_type' => $qrisType,
                'qris_image' => $qrisImage
            ]
        ], 201);
    }
}
