<?php

namespace App\Services;

use App\Models\{
    Transaction, TransactionItem, TransactionPayment,
    Member, MemberPoint, MemberPointConfig,
    Stock, StockMutation, CashRegister, Product
};
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class PosService
{
    /**
     * Proses transaksi penjualan lengkap
     */
    public function processTransaction(array $data, int $userId, int $branchId, int $tenantId): Transaction
    {
        return DB::transaction(function () use ($data, $userId, $branchId, $tenantId) {

            // Hitung totals
            $subtotal        = 0;
            $totalDiscount   = 0;
            $totalTax        = 0;
            $processedItems  = [];

            foreach ($data['items'] as $item) {
                $product = Product::find($item['product_id']);
                $qty     = (float) $item['quantity'];
                $price   = (float) $item['unit_price'];
                $disc    = (float) ($item['discount_amount'] ?? 0);
                $taxRate = $product ? (float) $product->tax_rate : 0;

                $itemSubtotal = ($price * $qty) - $disc;
                $taxAmount    = $product && $product->tax_type === 'exclusive'
                    ? $itemSubtotal * ($taxRate / 100) : 0;
                $itemTotal    = $itemSubtotal + $taxAmount;

                $subtotal      += $itemSubtotal;
                $totalDiscount += $disc;
                $totalTax      += $taxAmount;

                $variantId = $item['variant_id'] ?? null;
                $basePrice = 0;
                if ($product) {
                    if ($variantId) {
                        $variant = $product->variants()->find($variantId);
                        $basePrice = $variant && (float)$variant->base_price > 0 
                            ? (float)$variant->base_price 
                            : (float)$product->base_price;
                    } else {
                        $basePrice = (float)$product->base_price;
                    }
                } else {
                    $basePrice = isset($item['base_price']) ? (float)$item['base_price'] : 0;
                }

                $processedItems[] = array_merge($item, [
                    'product_name'    => $product ? $product->name : ($item['product_name'] ?? 'Unknown'),
                    'base_price'      => $basePrice,
                    'discount_amount' => $disc,
                    'subtotal'        => $itemSubtotal,
                    'tax_rate'        => $taxRate,
                    'tax_amount'      => $taxAmount,
                    'total'           => $itemTotal,
                ]);
            }

            $extraDiscount = (float) ($data['discount_amount'] ?? 0);

            // Pajak level toko (dikirim dari frontend berdasarkan pengaturan toko)
            $storeTaxAmount = (float) ($data['tax_amount'] ?? 0);

            $total = $subtotal + $totalTax + $storeTaxAmount - $extraDiscount + (float)($data['service_charge'] ?? 0);

            // Hitung poin yang akan digunakan
            $pointValue    = (float)($data['point_value'] ?? 0);
            $pointRedeemed = 0;
            $finalTotal    = $total - $pointValue;

            // Hitung kembalian
            $paidAmount   = (float)($data['paid_amount'] ?? $finalTotal);
            $changeAmount = max(0, $paidAmount - $finalTotal);

            // Check monthly transaction limit dynamically based on plan
            $subscription = \App\Models\TenantSubscription::where('tenant_id', $tenantId)->where('status', 'active')->first();
            $plan = $subscription ? $subscription->plan : null;
            if ($plan && $plan->max_transactions_monthly > 0) {
                $monthStart = now()->startOfMonth();
                $monthEnd = now()->endOfMonth();
                $currentTxCount = Transaction::where('tenant_id', $tenantId)
                    ->whereBetween('created_at', [$monthStart, $monthEnd])
                    ->count();
                if ($currentTxCount >= $plan->max_transactions_monthly) {
                    throw new \Exception("Batas transaksi bulanan Anda ({$plan->max_transactions_monthly} transaksi) telah tercapai. Silakan upgrade paket Anda untuk transaksi tanpa batas.");
                }
            }

            // Buat transaksi
            $transaction = Transaction::create([
                'tenant_id'        => $tenantId,
                'branch_id'        => $branchId,
                'user_id'          => $userId,
                'member_id'        => $data['member_id'] ?? null,
                'transaction_code' => Transaction::generateCode($branchId),
                'local_id'         => $data['local_id'] ?? null,
                'device_id'        => $data['device_id'] ?? null,
                'type'             => 'sale',
                'subtotal'         => $subtotal,
                'discount_amount'  => $extraDiscount + $totalDiscount,
                'discount_type'    => $data['discount_type'] ?? null,
                'discount_ref'     => $data['discount_ref'] ?? null,
                'tax_amount'       => $totalTax + $storeTaxAmount,
                'service_charge'   => $data['service_charge'] ?? 0,
                'total'            => $finalTotal,
                'paid_amount'      => $paidAmount,
                'change_amount'    => $changeAmount,
                'point_value'      => $pointValue,
                'status'           => $data['status'] ?? 'completed',
                'sync_status'      => 'synced',
                'notes'            => $data['notes'] ?? null,
                'receipt_number'   => $data['receipt_number'] ?? null,
                // FnB fields
                'order_type'       => $data['order_type'] ?? null,
                'table_number'     => $data['table_number'] ?? null,
                'queue_number'     => $data['queue_number'] ?? null,
            ]);

            // Simpan items
            foreach ($processedItems as $item) {
                TransactionItem::create(array_merge($item, [
                    'transaction_id' => $transaction->id,
                ]));
            }

            // Simpan payments
            $kasbonAmount = 0;
            foreach (($data['payments'] ?? []) as $payment) {
                TransactionPayment::create(array_merge($payment, [
                    'transaction_id' => $transaction->id,
                ]));
                if ($payment['method'] === 'kasbon') {
                    $kasbonAmount += (float) $payment['amount'];
                }
            }

            // Jika ada pembayaran kasbon, buat record Debt
            if ($kasbonAmount > 0 && ($data['member_id'] ?? null)) {
                \App\Models\Debt::create([
                    'tenant_id'      => $tenantId,
                    'member_id'      => $data['member_id'],
                    'transaction_id' => $transaction->id,
                    'debt_code'      => 'KB-' . now()->format('YmdHis') . '-' . strtoupper(\Illuminate\Support\Str::random(4)),
                    'amount'         => $kasbonAmount,
                    'paid_amount'    => 0,
                    'status'         => 'unpaid',
                    'due_date'       => isset($data['due_date']) ? $data['due_date'] : null,
                    'notes'          => $data['notes'] ?? null,
                ]);
            }

            // Kurangi stok & akumulasikan saldo hutang konsinyasi hanya jika status adalah 'completed'
            if ($transaction->status === 'completed') {
                $this->deductStock($processedItems, $branchId, $userId, $transaction);
                $this->accrueConsignmentBalance($processedItems, $tenantId);
            }

            // Update poin member hanya jika status adalah 'completed'
            if ($transaction->status === 'completed' && ($data['member_id'] ?? null)) {
                $this->handleMemberPoints($transaction, $tenantId);
            }

            // Update cash register hanya jika status adalah 'completed'
            if ($transaction->status === 'completed') {
                $this->updateCashRegister($branchId, $finalTotal, $paidAmount, $data['payments'] ?? []);
            }

            return $transaction->load(['items', 'payments', 'member', 'cashier']);
        });

        // Kirim nota otomatis jika diaktifkan (diluar DB::transaction)
        try {
            $this->autoSendReceipt($transaction, $tenantId);
        } catch (\Exception $e) {
            \Illuminate\Support\Facades\Log::error("Failed to auto send receipt: " . $e->getMessage());
        }

        return $transaction;
    }

    /**
     * Kurangi stok setelah transaksi.
     * Mendukung produk dengan varian — stok dikurangi per variant_id jika ada.
     */
    protected function deductStock(array $items, int $branchId, int $userId, Transaction $transaction): void
    {
        foreach ($items as $item) {
            if (empty($item['product_id'])) continue;

            $product   = Product::find($item['product_id']);
            $variantId = $item['variant_id'] ?? null;

            // Cek apakah perlu track stok
            if (!$product) continue;

            if ($product->is_bundle) {
                // Deduct stock for all child components
                $components = $product->bundleComponents()->get();
                foreach ($components as $component) {
                    $childProduct = Product::find($component->child_product_id);
                    if (!$childProduct) continue;

                    $childVariantId = $component->child_variant_id;

                    // Skip deduction if component product doesn't track stock
                    if ($childVariantId) {
                        $variant = \App\Models\ProductVariant::find($childVariantId);
                        if (!$variant || !$variant->track_stock) continue;
                    } else {
                        if (!$childProduct->track_stock) continue;
                    }

                    // Query stock for component product/variant
                    $stockQuery = ['product_id' => $childProduct->id, 'branch_id' => $branchId];
                    if ($childVariantId) {
                        $stockQuery['variant_id'] = $childVariantId;
                        $stock = Stock::firstOrCreate(
                            $stockQuery,
                            ['quantity' => 0, 'min_stock' => 0]
                        );
                    } else {
                        $stock = Stock::where('product_id', $childProduct->id)
                            ->where('branch_id', $branchId)
                            ->whereNull('variant_id')
                            ->first();
                        if (!$stock) {
                            $stock = Stock::create(array_merge($stockQuery, ['quantity' => 0, 'min_stock' => 0]));
                        }
                    }

                    $before = (float) $stock->quantity;
                    // Deduct: item.quantity * component.quantity
                    $deductQty = (float)$item['quantity'] * (float)$component->quantity;
                    $after  = $before - $deductQty;

                    if ($after < 0 && !$childProduct->allow_negative_stock) {
                        $variantLabel = $childVariantId
                            ? (\App\Models\ProductVariant::find($childVariantId)?->value ?? "varian #{$childVariantId}")
                            : '';
                        $label = $childProduct->name . ($variantLabel ? " ({$variantLabel})" : '');
                        throw new \Exception("Stok komponen {$label} tidak mencukupi untuk paket {$product->name}. Sisa: {$before}");
                    }

                    $stock->update(['quantity' => $after]);

                    // Sync stock to TikTok if it is a TikTok-synced product
                    if ($childProduct && !empty($childProduct->tiktok_product_id) && !empty($childProduct->tiktok_sku_id)) {
                        try {
                            $tenant = \App\Models\Tenant::find($transaction->tenant_id);
                            if ($tenant) {
                                \Illuminate\Support\Facades\Http::timeout(3)->post("http://127.0.0.1:8001/api/internal/tiktok/sync-product-stock?tenant={$tenant->slug}", [
                                    'product_id' => $childProduct->id,
                                    'tiktok_product_id' => $childProduct->tiktok_product_id,
                                    'tiktok_sku_id' => $childProduct->tiktok_sku_id,
                                    'branch_id' => $branchId,
                                    'quantity' => $after
                                ]);
                            }
                        } catch (\Exception $e) {
                            \Illuminate\Support\Facades\Log::warning("TikTok stock sync failed: " . $e->getMessage());
                        }
                    }

                    // Record stock mutation for the component
                    \App\Models\StockMutation::create([
                        'product_id'      => $childProduct->id,
                        'branch_id'       => $branchId,
                        'user_id'         => $userId,
                        'type'            => 'sale',
                        'quantity'        => -$deductQty,
                        'quantity_before' => $before,
                        'quantity_after'  => $after,
                        'notes'           => "Penjualan paket '{$product->name}' (No. Transaksi: {$transaction->receipt_number})",
                    ]);
                }
                
                // Done processing bundle components
                continue;
            }

            if ($variantId) {
                // Produk punya varian — cek track_stock di level varian
                $variant = \App\Models\ProductVariant::find($variantId);
                if (!$variant || !$variant->track_stock) continue;
            } else {
                // Produk tanpa varian — cek track_stock di level produk
                if (!$product->track_stock) continue;
            }

            // Query stok yang tepat: sertakan variant_id jika ada
            $stockQuery = ['product_id' => $item['product_id'], 'branch_id' => $branchId];
            if ($variantId) {
                $stockQuery['variant_id'] = $variantId;
            } else {
                // Untuk produk tanpa varian, pastikan variant_id NULL
                $stock = Stock::where('product_id', $item['product_id'])
                    ->where('branch_id', $branchId)
                    ->whereNull('variant_id')
                    ->first();
                if (!$stock) {
                    $stock = Stock::create(array_merge($stockQuery, ['quantity' => 0, 'min_stock' => 0]));
                }
            }

            if ($variantId) {
                $stock = Stock::firstOrCreate(
                    $stockQuery,
                    ['quantity' => 0, 'min_stock' => 0]
                );
            }

            $before = (float) $stock->quantity;
            $after  = $before - (float) $item['quantity'];

            if ($after < 0 && !$product->allow_negative_stock) {
                $variantLabel = $variantId
                    ? (\App\Models\ProductVariant::find($variantId)?->value ?? "varian #{$variantId}")
                    : '';
                $label = $product->name . ($variantLabel ? " ({$variantLabel})" : '');
                throw new \Exception("Stok {$label} tidak mencukupi. Sisa: {$before}");
            }

            $stock->update(['quantity' => $after]);

            // Sync stock to TikTok if it is a TikTok-synced product
            if ($product && !empty($product->tiktok_product_id) && !empty($product->tiktok_sku_id)) {
                try {
                    $tenant = \App\Models\Tenant::find($transaction->tenant_id);
                    if ($tenant) {
                        \Illuminate\Support\Facades\Http::timeout(3)->post("http://127.0.0.1:8001/api/internal/tiktok/sync-product-stock?tenant={$tenant->slug}", [
                            'product_id' => $product->id,
                            'tiktok_product_id' => $product->tiktok_product_id,
                            'tiktok_sku_id' => $product->tiktok_sku_id,
                            'branch_id' => $branchId,
                            'quantity' => $after,
                        ]);
                    }
                } catch (\Exception $e) {
                    \Illuminate\Support\Facades\Log::error("Failed to trigger TikTok stock sync for POS sale: " . $e->getMessage());
                }
            }

            // Trigger low stock notifications (WhatsApp & Email)
            try {
                $this->checkAndNotifyLowStock($product, $stock, $transaction, $before, $after);
            } catch (\Exception $e) {
                \Illuminate\Support\Facades\Log::error("Failed to notify low stock: " . $e->getMessage());
            }

            StockMutation::create([
                'product_id'      => $item['product_id'],
                'branch_id'       => $branchId,
                'user_id'         => $userId,
                'type'            => 'sale',
                'quantity'        => -(float)$item['quantity'],
                'quantity_before' => $before,
                'quantity_after'  => $after,
                'base_price'      => $item['base_price'],
                'reference_id'    => $transaction->id,
                'reference_type'  => Transaction::class,
            ]);
        }
    }

    /**
     * Cek dan kirim notifikasi jika stok menipis (drop di bawah threshold).
     */
    protected function checkAndNotifyLowStock(Product $product, Stock $stock, Transaction $transaction, float $before, float $after): void
    {
        // Cek apakah tracking stok aktif
        if (!$product->track_stock) return;

        // Tentukan batas threshold
        $threshold = (float) ($stock->min_stock > 0 
            ? $stock->min_stock 
            : ($product->min_stock_alert > 0 ? $product->min_stock_alert : 5));

        // Pemicu: Hanya jika stok sebelum transaksi masih di atas threshold, 
        // dan setelah transaksi turun di bawah atau sama dengan threshold.
        // Ini memastikan notifikasi terkirim tepat 1 kali pada titik transisi.
        if ($before > $threshold && $after <= $threshold) {
            $tenant = \App\Models\Tenant::find($transaction->tenant_id);
            $branch = \App\Models\Branch::find($stock->branch_id);

            if (!$tenant) return;

            $tenantName = $tenant->name;
            $branchName = $branch ? $branch->name : 'Outlet Utama';
            $productName = $product->name;
            if ($stock->variant_id) {
                $variant = \App\Models\ProductVariant::find($stock->variant_id);
                if ($variant) {
                    $productName .= ' (' . trim($variant->name . ' ' . $variant->value) . ')';
                }
            }
            $sku = $product->sku ?: $product->barcode;
            $currentStock = $after;
            $appUrl = config('app.frontend_url', config('app.url', 'http://localhost'));
            $loginUrl = rtrim($appUrl, '/') . '/login';

            // 1. KIRIM WHATSAPP NOTIFIKASI VIA GATEWAY
            if (!empty($tenant->phone)) {
                try {
                    $waMessage = "⚠️ *[PERINGATAN STOK MENIPIS]* ⚠️\n\n"
                        . "Halo Kak *{$tenantName}*,\n"
                        . "Stok produk berikut di outlet *{$branchName}* sudah menipis dan berada di bawah batas minimal:\n\n"
                        . "📦 *Produk*: {$productName}\n"
                        . "🆔 *SKU/Barcode*: " . ($sku ?: '-') . "\n"
                        . "🛑 *Sisa Stok*: {$currentStock} Unit\n"
                        . "📉 *Batas Minimal*: {$threshold} Unit\n\n"
                        . "Segera lakukan pengisian ulang (restock) melalui Purchase Order agar transaksi outlet Anda tidak terganggu.\n\n"
                        . "Masuk Dashboard POS: {$loginUrl}\n\n"
                        . "Terima kasih!";

                    $whatsappService = app(\App\Services\WhatsappService::class);
                    $whatsappService->sendMessage(
                        $tenant->phone,
                        $waMessage,
                        'text',
                        null,
                        'superadmin'
                    );
                } catch (\Exception $e) {
                    \Illuminate\Support\Facades\Log::error("Failed to send low stock WhatsApp: " . $e->getMessage());
                }
            }

            // 2. KIRIM EMAIL NOTIFIKASI (DELAYED BY 15 SECONDS ASYNCHRONOUSLY)
            if (!empty($tenant->email)) {
                try {
                    \App\Jobs\SendLowStockEmailJob::dispatch(
                        $tenant->email,
                        $tenantName,
                        $branchName,
                        $productName,
                        $sku,
                        (int) $currentStock,
                        (int) $threshold,
                        $loginUrl
                    )->delay(now()->addSeconds(15));
                } catch (\Exception $e) {
                    \Illuminate\Support\Facades\Log::error("Failed to queue low stock email to {$tenant->email}: " . $e->getMessage());
                }
            }
        }
    }

    /**
     * Handle earn dan redeem poin member
     */
    protected function handleMemberPoints(Transaction $transaction, int $tenantId): void
    {
        $member = Member::find($transaction->member_id);
        if (!$member) return;

        $config = MemberPointConfig::where('tenant_id', $tenantId)->first();
        if (!$config || !$config->is_enabled) return;

        // Redeem poin dulu jika ada
        if ($transaction->point_value > 0) {
            $pointsRedeemed = ceil($transaction->point_value / $config->redeem_rate);
            $before = (float) $member->total_points;
            $after  = max(0, $before - $pointsRedeemed);

            MemberPoint::create([
                'member_id'      => $member->id,
                'transaction_id' => $transaction->id,
                'type'           => 'redeem',
                'points'         => -$pointsRedeemed,
                'balance_before' => $before,
                'balance_after'  => $after,
                'notes'          => "Redeem pada transaksi {$transaction->transaction_code}",
            ]);
            $member->total_points = $after;
        }

        // Hitung poin yang didapat
        $earnPoints = $config->calculatePoints(
            (float) $transaction->total,
            $member->total_transactions + 1
        );

        if ($earnPoints > 0) {
            $expiredAt = $config->point_expiry_days > 0
                ? now()->addDays($config->point_expiry_days) : null;

            $before = (float) $member->total_points;
            $after  = $before + $earnPoints;

            MemberPoint::create([
                'member_id'      => $member->id,
                'transaction_id' => $transaction->id,
                'type'           => 'earn',
                'points'         => $earnPoints,
                'balance_before' => $before,
                'balance_after'  => $after,
                'expired_at'     => $expiredAt,
                'notes'          => "Poin dari transaksi {$transaction->transaction_code}",
            ]);
            $member->total_points = $after;
        }

        // Update statistik member
        $member->increment('total_transactions');
        $member->total_spent += $transaction->total;
        $member->save();

        // Update kolom transaksi
        $transaction->update([
            'point_earned'   => $earnPoints,
            'point_redeemed' => $transaction->point_value > 0
                ? ceil($transaction->point_value / $config->redeem_rate) : 0,
        ]);
    }

    /**
     * Update saldo dan statistik cash register
     */
    protected function updateCashRegister(int $branchId, float $total, float $paid, array $payments): void
    {
        $register = CashRegister::where('branch_id', $branchId)->where('status', 'open')->first();
        if (!$register) return;

        $cashPayment = collect($payments)
            ->where('method', 'cash')
            ->sum('amount');

        $register->increment('total_sales', $total);
        $register->increment('total_cash_in', $cashPayment);
        $register->increment('total_transactions', 1);
    }

    /**
     * Proses return/retur transaksi
     */
    public function processReturn(Transaction $originalTransaction, array $returnItems, int $userId): Transaction
    {
        return DB::transaction(function () use ($originalTransaction, $returnItems, $userId) {
            $returnTotal = collect($returnItems)->sum(fn($i) => $i['total']);

            $returnTrx = Transaction::create([
                'tenant_id'        => $originalTransaction->tenant_id,
                'branch_id'        => $originalTransaction->branch_id,
                'user_id'          => $userId,
                'member_id'        => $originalTransaction->member_id,
                'transaction_code' => 'RTN' . now()->format('YmdHis'),
                'type'             => 'return',
                'return_of_id'     => $originalTransaction->id,
                'subtotal'         => $returnTotal,
                'total'            => $returnTotal,
                'paid_amount'      => $returnTotal,
                'status'           => 'completed',
                'sync_status'      => 'synced',
            ]);

            foreach ($returnItems as $item) {
                TransactionItem::create(array_merge($item, ['transaction_id' => $returnTrx->id]));

                // Kembalikan stok
                $stock = Stock::where('product_id', $item['product_id'])
                    ->where('branch_id', $originalTransaction->branch_id)->first();
                if ($stock) {
                    $before = (float) $stock->quantity;
                    $after  = $before + (float) $item['quantity'];
                    $stock->update(['quantity' => $after]);

                    // Sync stock to TikTok if it is a TikTok-synced product
                    $product = Product::find($item['product_id']);
                    if ($product && !empty($product->tiktok_product_id) && !empty($product->tiktok_sku_id)) {
                        try {
                            $tenant = \App\Models\Tenant::find($originalTransaction->tenant_id);
                            if ($tenant) {
                                \Illuminate\Support\Facades\Http::timeout(3)->post("http://127.0.0.1:8001/api/internal/tiktok/sync-product-stock?tenant={$tenant->slug}", [
                                    'product_id' => $product->id,
                                    'tiktok_product_id' => $product->tiktok_product_id,
                                    'tiktok_sku_id' => $product->tiktok_sku_id,
                                    'branch_id' => $originalTransaction->branch_id,
                                    'quantity' => $after,
                                ]);
                            }
                        } catch (\Exception $e) {
                            \Illuminate\Support\Facades\Log::error("Failed to trigger TikTok stock sync for POS return: " . $e->getMessage());
                        }
                    }

                    StockMutation::create([
                        'product_id'      => $item['product_id'],
                        'branch_id'       => $originalTransaction->branch_id,
                        'user_id'         => $userId,
                        'type'            => 'return_sale',
                        'quantity'        => (float)$item['quantity'],
                        'quantity_before' => $before,
                        'quantity_after'  => $after,
                        'base_price'      => $item['base_price'],
                        'reference_id'    => $returnTrx->id,
                        'reference_type'  => Transaction::class,
                    ]);
                }
            }
            
            $this->deductConsignmentBalance($returnItems, (int) $originalTransaction->tenant_id);
            $originalTransaction->update(['status' => 'returned']);

            return $returnTrx->load(['items', 'cashier']);
        });
    }

    /**
     * Sync transaksi offline dari device
     */
    public function syncOfflineTransaction(array $payload, int $branchId, int $tenantId): array
    {
        $localId = $payload['local_id'];

        // Cek duplikat
        $existing = Transaction::where('local_id', $localId)
            ->where('branch_id', $branchId)->first();

        if ($existing) {
            DB::table('offline_sync_queues')->updateOrInsert(
                ['tenant_id' => $tenantId, 'branch_id' => $branchId, 'local_id' => $localId],
                [
                    'device_id' => $payload['device_id'] ?? 'mobile-pos',
                    'payload' => json_encode($payload),
                    'status' => 'synced',
                    'synced_at' => now(),
                    'created_at' => now(),
                    'updated_at' => now()
                ]
            );

            return ['status' => 'duplicate', 'transaction_id' => $existing->id, 'transaction_code' => $existing->transaction_code];
        }

        try {
            // Gunakan timestamp dari device
            $createdAt = $payload['created_at'] ?? now();

            $transaction = $this->processTransaction(
                $payload,
                $payload['user_id'],
                $branchId,
                $tenantId
            );

            $transaction->update(['sync_status' => 'synced', 'created_at' => $createdAt]);

            DB::table('offline_sync_queues')->updateOrInsert(
                ['tenant_id' => $tenantId, 'branch_id' => $branchId, 'local_id' => $localId],
                [
                    'device_id' => $payload['device_id'] ?? 'mobile-pos',
                    'payload' => json_encode($payload),
                    'status' => 'synced',
                    'synced_at' => now(),
                    'created_at' => now(),
                    'updated_at' => now()
                ]
            );

            return ['status' => 'synced', 'transaction_id' => $transaction->id, 'transaction_code' => $transaction->transaction_code];
        } catch (\Exception $e) {
            DB::table('offline_sync_queues')->updateOrInsert(
                ['tenant_id' => $tenantId, 'branch_id' => $branchId, 'local_id' => $localId],
                [
                    'device_id' => $payload['device_id'] ?? 'mobile-pos',
                    'payload' => json_encode($payload),
                    'status' => 'failed',
                    'error_message' => $e->getMessage(),
                    'created_at' => now(),
                    'updated_at' => now()
                ]
            );

            return ['status' => 'failed', 'error' => $e->getMessage(), 'local_id' => $localId];
        }
    }

    /**
     * Dipanggil setelah iPaymu konfirmasi pembayaran lunas.
     * Update cash register sesuai dengan jumlah transaksi yang sudah completed.
     */
    public function postCompletedPayment(Transaction $transaction): void
    {
        DB::transaction(function () use ($transaction) {
            $payments = $transaction->payments;
            $this->updateCashRegister(
                (int) $transaction->branch_id,
                (float) $transaction->total,
                (float) $transaction->paid_amount,
                $payments->map(fn ($p) => ['method' => $p->method, 'amount' => (float) $p->amount])->toArray()
            );

            // Kurangi stok & akumulasikan saldo hutang konsinyasi saat pembayaran lunas
            $itemsArray = $transaction->items->map(fn($item) => [
                'product_id' => $item->product_id,
                'variant_id' => $item->variant_id,
                'quantity'   => $item->quantity,
                'base_price' => $item->base_price,
            ])->toArray();
            $this->deductStock($itemsArray, (int)$transaction->branch_id, (int)$transaction->user_id, $transaction);
            $this->accrueConsignmentBalance($itemsArray, (int)$transaction->tenant_id);

            // Update poin member jika ada member terdaftar
            if ($transaction->member_id) {
                $this->handleMemberPoints($transaction, (int)$transaction->tenant_id);
            }
        });
    }

    /**
     * Proses transaksi PPOB kasir
     */
    public function checkoutPpob(array $data, int $userId, int $branchId, int $tenantId): array
    {
        $ppobProduct = \App\Models\PpobProduct::findOrFail($data['ppob_product_id']);
        
        // Prevent duplicate transaction/accidental double click within 30 seconds
        $duplicateTrx = \App\Models\PpobTransaction::where('tenant_id', $tenantId)
            ->where('ppob_product_id', $data['ppob_product_id'])
            ->where('customer_no', $data['customer_no'])
            ->whereIn('status', ['success', 'pending', 'processing'])
            ->where('created_at', '>=', now()->subSeconds(30))
            ->first();

        if ($duplicateTrx) {
            throw new \Exception('Transaksi serupa ke nomor ini baru saja dilakukan atau sedang diproses. Harap tunggu 30 detik untuk menghindari transaksi ganda.');
        }

        $sellPrice = $ppobProduct->getPriceForTenant($tenantId);
        $adminPrice = $ppobProduct->getAdminPrice();
        $profit = $sellPrice - $adminPrice; // Keuntungan merchant = harga jual ke pelanggan - harga beli dari admin
        $refId = 'PPOB-' . strtoupper(Str::random(10));

        // Cek Saldo Tenant / Owner Toko (harus mencukupi harga admin/modal mereka)
        $tenant = \App\Models\Tenant::findOrFail($tenantId);
        if ($tenant->ppob_balance < $adminPrice) {
            throw new \Exception('Saldo PPOB owner tidak mencukupi untuk melakukan transaksi ini (Saldo: Rp ' . number_format($tenant->ppob_balance, 0, ',', '.') . ', Butuh: Rp ' . number_format($adminPrice, 0, ',', '.') . ').');
        }

        // Panggil Digiflazz API
        $digiflazz = app(\App\Services\DigiflazzService::class);
        $res = $digiflazz->topup($ppobProduct->product_code, $data['customer_no'], $refId);

        if (isset($res['error'])) {
            throw new \Exception('Digiflazz Error: ' . $res['error']);
        }

        if (isset($res['data'])) {
            $dataField = $res['data'];
            $rc = $dataField['rc'] ?? null;
            if ($rc && $rc !== '00') {
                throw new \Exception('Digiflazz Error: ' . ($dataField['message'] ?? 'Response code ' . $rc));
            }
        } else {
            throw new \Exception('Digiflazz Error: Respon API tidak valid.');
        }

        // Tentukan status awal
        $digiflazzStatus = strtolower($dataField['status'] ?? 'pending');
        $statusMap = [
            'sukses' => 'success',
            'gagal'  => 'failed',
            'pending'=> 'pending',
        ];
        $mappedStatus = $statusMap[$digiflazzStatus] ?? 'pending';

        if ($mappedStatus === 'failed') {
            throw new \Exception('Digiflazz Error: Transaksi gagal. ' . ($dataField['message'] ?? ''));
        }

        return DB::transaction(function () use ($data, $userId, $branchId, $tenantId, $ppobProduct, $sellPrice, $adminPrice, $profit, $refId, $dataField, $mappedStatus, $tenant) {
            // Potong saldo PPOB owner sebesar harga admin/harga beli merchant
            $balanceBefore = $tenant->ppob_balance;
            $tenant->decrement('ppob_balance', $adminPrice);
            $balanceAfter = $tenant->fresh()->ppob_balance;

            // Buat transaksi utama
            $transaction = Transaction::create([
                'tenant_id'        => $tenantId,
                'branch_id'        => $branchId,
                'user_id'          => $userId,
                'transaction_code' => Transaction::generateCode($branchId),
                'type'             => 'ppob',
                'subtotal'         => $sellPrice,
                'discount_amount'  => 0,
                'tax_amount'       => 0,
                'service_charge'   => 0,
                'total'            => $sellPrice,
                'paid_amount'      => $sellPrice,
                'change_amount'    => 0,
                'status'           => 'completed',
                'sync_status'      => 'synced',
                'notes'            => $data['notes'] ?? 'Transaksi PPOB: ' . $ppobProduct->name,
            ]);

            // Buat payment
            TransactionPayment::create([
                'transaction_id' => $transaction->id,
                'method'         => $data['payment_method'],
                'amount'         => $sellPrice,
            ]);

            // Buat Transaction Item (modal/base_price dicatat sebagai harga beli merchant dari admin)
            TransactionItem::create([
                'transaction_id'  => $transaction->id,
                'product_id'      => null,
                'product_name'    => $ppobProduct->name,
                'quantity'        => 1,
                'unit_price'      => $sellPrice,
                'base_price'      => $adminPrice,
                'discount_amount' => 0,
                'subtotal'        => $sellPrice,
                'tax_rate'        => 0,
                'tax_amount'      => 0,
                'total'           => $sellPrice,
                'is_ppob'         => true,
                'ppob_data'       => ['customer_no' => $data['customer_no']],
            ]);

            // Buat PPOB Transaction
            $ppobTrx = \App\Models\PpobTransaction::create([
                'tenant_id'       => $tenantId,
                'branch_id'       => $branchId,
                'user_id'         => $userId,
                'transaction_id'  => $transaction->id,
                'ppob_product_id' => $ppobProduct->id,
                'ref_id'          => $refId,
                'customer_no'     => $data['customer_no'],
                'customer_name'   => $dataField['customer_name'] ?? null,
                'base_price'      => $ppobProduct->base_price, // Catat harga modal asli Digiflazz untuk record superadmin
                'sell_price'      => $sellPrice,
                'admin_fee'       => $ppobProduct->admin_fee,
                'profit'          => $profit, // Profit merchant
                'serial_number'   => $dataField['sn'] ?? null,
                'status'          => $mappedStatus,
                'message'         => $dataField['message'] ?? null,
                'response_data'   => $dataField,
                'processed_at'    => now(),
            ]);

            // Buat mutasi saldo PPOB
            \App\Models\TenantPpobMutation::create([
                'tenant_id'      => $tenantId,
                'type'           => 'deduction',
                'amount'         => $adminPrice,
                'balance_before' => $balanceBefore,
                'balance_after'  => $balanceAfter,
                'description'    => 'Transaksi PPOB: ' . $ppobProduct->name . ' (' . $data['customer_no'] . ')',
                'reference_id'   => $transaction->id,
                'reference_type' => Transaction::class,
            ]);

            // Update cash register
            $this->updateCashRegister($branchId, $sellPrice, $sellPrice, [
                ['method' => $data['payment_method'], 'amount' => $sellPrice]
            ]);

            return [
                'transaction'      => $transaction,
                'ppob_transaction' => $ppobTrx
            ];
        });
    }

    /**
     * Otomatis kirim nota via WhatsApp dan/atau Email jika diaktifkan di pengaturan toko
     */
    public function autoSendReceipt(Transaction $transaction, int $tenantId): void
    {
        $tenant = \App\Models\Tenant::find($tenantId);
        if (!$tenant) return;

        $settings = $tenant->settings ?? [];
        $sendWa   = (bool) ($settings['send_receipt_wa'] ?? false);
        $sendEmail = (bool) ($settings['send_receipt_email'] ?? false);

        // Hanya jika diaktifkan dan ada member terdaftar
        if (!$sendWa && !$sendEmail) return;
        if (!$transaction->member_id) return;

        $member = \App\Models\Member::find($transaction->member_id);
        if (!$member) return;

        $transaction->load(['items', 'payments', 'cashier']);
        $cashierName = $transaction->cashier ? $transaction->cashier->name : 'Kasir';
        $date = $transaction->created_at ? $transaction->created_at->format('d/m/Y H:i') : now()->format('d/m/Y H:i');

        // 1. KIRIM VIA EMAIL
        if ($sendEmail && !empty($member->email)) {
            try {
                \Illuminate\Support\Facades\Mail::to($member->email)->send(
                    new \App\Mail\ReceiptMail(
                        $tenant->name,
                        $transaction->transaction_code,
                        $date,
                        $cashierName,
                        $member->name,
                        $transaction->items->toArray(),
                        (float) $transaction->subtotal,
                        (float) $transaction->discount_amount,
                        (float) $transaction->tax_amount + (float) $transaction->service_charge,
                        (float) $transaction->total,
                        (float) $transaction->paid_amount,
                        (float) $transaction->change_amount
                    )
                );
            } catch (\Exception $e) {
                \Illuminate\Support\Facades\Log::error("Failed to auto send email receipt: " . $e->getMessage());
            }
        }

        // 2. KIRIM VIA WHATSAPP (INWHATSAPP)
        if ($sendWa && !empty($member->phone)) {
            try {
                // Buat teks nota yang rapi
                $waMessage = "🧾 *NOTA PEMBAYARAN* 🧾\n"
                    . "*{$tenant->name}*\n\n"
                    . "Invoice: {$transaction->transaction_code}\n"
                    . "Tanggal: {$date}\n"
                    . "Kasir: {$cashierName}\n"
                    . "Pelanggan: {$member->name}\n"
                    . "---------------------------------\n";

                foreach ($transaction->items as $item) {
                    $waMessage .= "• {$item->product_name}\n"
                        . "  {$item->quantity} x Rp " . number_format($item->unit_price, 0, ',', '.') . " = Rp " . number_format($item->total, 0, ',', '.') . "\n";
                }

                $waMessage .= "---------------------------------\n"
                    . "Subtotal: Rp " . number_format($transaction->subtotal, 0, ',', '.') . "\n";

                if ($transaction->discount_amount > 0) {
                    $waMessage .= "Diskon: -Rp " . number_format($transaction->discount_amount, 0, ',', '.') . "\n";
                }
                if (($transaction->tax_amount + $transaction->service_charge) > 0) {
                    $waMessage .= "Pajak/Layanan: +Rp " . number_format($transaction->tax_amount + $transaction->service_charge, 0, ',', '.') . "\n";
                }

                $waMessage .= "TOTAL: Rp " . number_format($transaction->total, 0, ',', '.') . "\n"
                    . "Bayar: Rp " . number_format($transaction->paid_amount, 0, ',', '.') . "\n"
                    . "Kembalian: Rp " . number_format($transaction->change_amount, 0, ',', '.') . "\n\n"
                    . "Terima kasih telah berbelanja di outlet kami!";

                if ($tenant->hasModule('inwhatsapp')) {
                    $customDelay = $settings['blast_delay'] ?? 5;
                    $whatsappService = app(\App\Services\WhatsappService::class);
                    $whatsappService->sendMessage(
                        $member->phone,
                        $waMessage,
                        'text',
                        null,
                        'tenant_' . $tenant->id,
                        $customDelay
                    );
                } else {
                    \Illuminate\Support\Facades\Log::info("WhatsApp module is inactive. Skipping WhatsApp receipt for tenant [{$tenant->name}]");
                }
            } catch (\Exception $e) {
                \Illuminate\Support\Facades\Log::error("Failed to auto send WA receipt: " . $e->getMessage());
            }
        }
    }

    /**
     * Akumulasikan saldo hutang konsinyasi ke pemasok/supplier jika produk terikat dengan supplier.
     */
    protected function accrueConsignmentBalance(array $items, int $tenantId): void
    {
        foreach ($items as $item) {
            if (empty($item['product_id'])) continue;

            $product = Product::find($item['product_id']);
            if (!$product || empty($product->supplier_id)) continue;

            $supplier = \App\Models\Supplier::where('id', $product->supplier_id)
                ->where('tenant_id', $tenantId)
                ->first();
                
            if ($supplier) {
                $amount = (float) $item['base_price'] * (float) $item['quantity'];
                if ($amount > 0) {
                    $supplier->increment('balance', $amount);
                }
            }
        }
    }

    /**
     * Kurangi/retur saldo hutang konsinyasi dari pemasok jika barang diretur.
     */
    protected function deductConsignmentBalance(array $items, int $tenantId): void
    {
        foreach ($items as $item) {
            if (empty($item['product_id'])) continue;

            $product = Product::find($item['product_id']);
            if (!$product || empty($product->supplier_id)) continue;

            $supplier = \App\Models\Supplier::where('id', $product->supplier_id)
                ->where('tenant_id', $tenantId)
                ->first();
                
            if ($supplier) {
                $amount = (float) $item['base_price'] * (float) $item['quantity'];
                if ($amount > 0) {
                    $supplier->decrement('balance', $amount);
                }
            }
        }
    }
}
