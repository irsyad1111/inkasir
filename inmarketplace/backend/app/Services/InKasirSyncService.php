<?php

namespace App\Services;

use App\Models\Transaction;
use App\Models\Member;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class InKasirSyncService
{
    /**
     * Get InKasir Backend URL
     */
    private static function getInKasirUrl()
    {
        return env('INKASIR_API_URL') ?? 'http://127.0.0.1:8000';
    }

    /**
     * Check if InKasir integration is connected/active for tenant
     */
    private static function isConnected($tenant)
    {
        if (!$tenant) {
            return false;
        }
        $settings = $tenant->settings;
        if (is_string($settings)) {
            $settings = json_decode($settings, true) ?? [];
        }
        return !empty($settings['is_inkasir_connected']);
    }

    /**
     * Sync storefront transaction/order details to InKasir
     */
    public static function syncTransaction(Transaction $transaction)
    {
        $tenant = $transaction->tenant;
        if (!self::isConnected($tenant)) {
            return;
        }

        $url = self::getInKasirUrl();

        // Load items and payments relation
        $transaction->load(['items', 'member']);
        $payment = $transaction->payments()->first();

        $itemsData = [];
        foreach ($transaction->items as $item) {
            $itemsData[] = [
                'sku' => $item->sku,
                'barcode' => $item->barcode,
                'product_name' => $item->product_name,
                'quantity' => (float)$item->quantity,
                'unit_price' => (float)$item->unit_price,
                'base_price' => (float)$item->base_price,
                'discount_amount' => (float)$item->discount_amount,
                'subtotal' => (float)$item->subtotal,
                'tax_rate' => (float)$item->tax_rate,
                'tax_amount' => (float)$item->tax_amount,
                'total' => (float)$item->total,
            ];
        }

        $payload = [
            'tenant_slug' => $tenant->slug,
            'transaction_code' => $transaction->transaction_code,
            'receipt_number' => $transaction->receipt_number,
            'type' => $transaction->type,
            'subtotal' => (float)$transaction->subtotal,
            'discount_amount' => (float)$transaction->discount_amount,
            'tax_amount' => (float)$transaction->tax_amount,
            'service_charge' => (float)$transaction->service_charge,
            'total' => (float)$transaction->total,
            'status' => $transaction->status,
            'notes' => $transaction->notes,
            'member_phone' => $transaction->member->phone ?? null,
            'member_name' => $transaction->member->name ?? null,
            'point_earned' => $transaction->point_earned ?? 0,
            'point_redeemed' => $transaction->point_redeemed ?? 0,
            'items' => $itemsData,
        ];

        if ($payment) {
            $payload['payment'] = [
                'method' => $payment->method,
                'amount' => (float)$payment->amount,
                'reference' => $payment->reference,
                'payment_data' => $payment->payment_data,
            ];
        }

        try {
            Http::timeout(3)->post(rtrim($url, '/') . '/api/public/sync-transaction', $payload);
        } catch (\Exception $e) {
            Log::warning('InKasir Sync: Failed to sync transaction ' . $transaction->transaction_code . ': ' . $e->getMessage());
        }
    }

    /**
     * Sync storefront registered buyer profile to InKasir loyalty system
     */
    public static function syncMember(Member $member)
    {
        $tenant = $member->tenant;
        if (!self::isConnected($tenant)) {
            return;
        }

        $url = self::getInKasirUrl();

        $payload = [
            'tenant_slug' => $tenant->slug,
            'name' => $member->name,
            'phone' => $member->phone,
            'email' => $member->email,
            'member_code' => $member->member_code,
            'total_points' => (int)$member->total_points,
            'total_spent' => (float)$member->total_spent,
            'total_transactions' => (int)$member->total_transactions,
            'joined_at' => $member->joined_at,
        ];

        try {
            Http::timeout(3)->post(rtrim($url, '/') . '/api/public/sync-member', $payload);
        } catch (\Exception $e) {
            Log::warning('InKasir Sync: Failed to sync member ' . $member->phone . ': ' . $e->getMessage());
        }
    }

    /**
     * Process product sync payload locally in InMarketplace (extracted to reuse in both internal endpoints and direct pull syncs)
     */
    public static function localSyncProduct($tenant, array $productPayload)
    {
        try {
            \Illuminate\Support\Facades\DB::beginTransaction();

            // 1. Sync Category if category_name is present
            $categoryId = null;
            if (!empty($productPayload['category_name'])) {
                $categoryName = $productPayload['category_name'];
                $category = \App\Models\Category::firstOrCreate([
                    'tenant_id' => $tenant->id,
                    'name' => $categoryName
                ], [
                    'slug' => \Illuminate\Support\Str::slug($categoryName),
                    'is_active' => true
                ]);
                $categoryId = $category->id;
            }

            // 2. Find existing product
            $product = null;
            $sku = $productPayload['sku'] ?? null;
            $barcode = $productPayload['barcode'] ?? null;
            $name = $productPayload['name'];

            if ($sku) {
                $product = \App\Models\Product::where('tenant_id', $tenant->id)->where('sku', $sku)->first();
            }
            if (!$product && $barcode) {
                $product = \App\Models\Product::where('tenant_id', $tenant->id)->where('barcode', $barcode)->first();
            }
            if (!$product) {
                $product = \App\Models\Product::where('tenant_id', $tenant->id)->where('name', $name)->first();
            }

            $taxType = $productPayload['tax_type'] ?? 'inclusive';
            if ($taxType === 'none') {
                $taxType = 'inclusive';
            }

            $productData = [
                'tenant_id' => $tenant->id,
                'category_id' => $categoryId,
                'name' => $name,
                'sku' => $sku,
                'barcode' => $barcode,
                'description' => $productPayload['description'] ?? null,
                'image' => $productPayload['image'] ?? null,
                'base_price' => $productPayload['base_price'] ?? 0,
                'sell_price' => $productPayload['sell_price'] ?? 0,
                'tax_type' => $taxType,
                'tax_rate' => $productPayload['tax_rate'] ?? 0,
                'track_stock' => filter_var($productPayload['track_stock'] ?? true, FILTER_VALIDATE_BOOLEAN),
                'is_active' => filter_var($productPayload['is_active'] ?? true, FILTER_VALIDATE_BOOLEAN),
                'product_source' => 'inkasir',
            ];

            if ($product) {
                $product->update($productData);
            } else {
                $product = \App\Models\Product::create($productData);
            }

            // Ensure Main Branch exists
            $mainBranch = $tenant->mainBranch;
            if (!$mainBranch) {
                $mainBranch = \App\Models\Branch::create([
                    'tenant_id' => $tenant->id,
                    'name' => 'Cabang Utama',
                    'code' => 'MAIN-' . $tenant->id,
                    'is_main' => true,
                    'is_active' => true,
                ]);
            }

            // 3. Sync Variants
            $variantPayloads = $productPayload['variants'] ?? [];
            $keepVariantIds = [];

            foreach ($variantPayloads as $vPayload) {
                $vName = $vPayload['name'];
                $vValue = $vPayload['value'];
                $vSku = $vPayload['sku'] ?? null;
                $vBarcode = $vPayload['barcode'] ?? null;

                $variant = null;
                if ($vSku) {
                    $variant = $product->variants()->where('sku', $vSku)->first();
                }
                if (!$variant && $vBarcode) {
                    $variant = $product->variants()->where('barcode', $vBarcode)->first();
                }
                if (!$variant) {
                    $variant = $product->variants()
                        ->where('name', $vName)
                        ->where('value', $vValue)
                        ->first();
                }

                $variantData = [
                    'name' => $vName,
                    'value' => $vValue,
                    'sku' => $vSku,
                    'barcode' => $vBarcode,
                    'base_price' => $vPayload['base_price'] ?? 0,
                    'price' => $vPayload['sell_price'] ?? 0,
                ];

                if ($variant) {
                    $variant->update($variantData);
                } else {
                    $variant = $product->variants()->create($variantData);
                }
                $keepVariantIds[] = $variant->id;

                // Sync Variant Stock if provided
                if (isset($vPayload['stock']) && $mainBranch) {
                    \App\Models\Stock::updateOrCreate([
                        'product_id' => $product->id,
                        'branch_id' => $mainBranch->id,
                        'variant_id' => $variant->id
                    ], [
                        'quantity' => $vPayload['stock']
                    ]);
                }
            }

            // Clean up deleted variants
            $product->variants()->whereNotIn('id', $keepVariantIds)->delete();

            // 4. Sync main product stock (only if it has no trackable variants, or if explicitly passed)
            if (empty($variantPayloads) && $mainBranch) {
                $stockQty = $productPayload['stock'] ?? 0;
                \App\Models\Stock::updateOrCreate([
                    'product_id' => $product->id,
                    'branch_id' => $mainBranch->id,
                    'variant_id' => null
                ], [
                    'quantity' => $stockQty
                ]);
            }

            \Illuminate\Support\Facades\DB::commit();
            return $product;

        } catch (\Exception $e) {
            \Illuminate\Support\Facades\DB::rollBack();
            Log::error('localSyncProduct failed: ' . $e->getMessage());
            throw $e;
        }
    }
}
