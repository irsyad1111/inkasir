<?php

namespace App\Services;

use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\SystemSetting;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class InMarketplaceSyncService
{
    /**
     * Flag to temporarily disable synchronization (e.g. to prevent loops)
     */
    public static $preventSync = false;

    /**
     * Get InMarketplace Backend URL
     */
    private static function getInMarketplaceUrl($tenant)
    {
        return SystemSetting::getVal('inmarketplace_backend_url') 
            ?? env('INMARKETPLACE_API_URL') 
            ?? 'http://127.0.0.1:8001';
    }

    /**
     * Check if InMarketplace sync is enabled/active for tenant
     */
    private static function shouldSync($tenant)
    {
        if (self::$preventSync) {
            return false;
        }
        if (!$tenant) {
            return false;
        }
        return $tenant->hasModule('inmarketplace');
    }

    /**
     * Sync a product to InMarketplace
     */
    public static function syncProduct(Product $product)
    {
        $tenant = $product->tenant;
        if (!self::shouldSync($tenant)) {
            return;
        }

        $url = self::getInMarketplaceUrl($tenant);
        $mainBranchId = $tenant->mainBranch->id ?? null;

        // Load variants and category relationships
        $product->load(['category', 'variants']);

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

        $payload = [
            'tenant_id' => $tenant->id,
            'product' => [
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
            ]
        ];

        try {
            Http::timeout(3)->post(rtrim($url, '/') . '/api/internal/products/sync', $payload);
        } catch (\Exception $e) {
            Log::warning('InMarketplace Sync: Failed to sync product ' . $product->id . ': ' . $e->getMessage());
        }
    }

    /**
     * Delete a product in InMarketplace
     */
    public static function deleteProduct(Product $product)
    {
        $tenant = $product->tenant;
        if (!self::shouldSync($tenant)) {
            return;
        }

        $url = self::getInMarketplaceUrl($tenant);

        $payload = [
            'tenant_id' => $tenant->id,
            'sku' => $product->sku,
            'barcode' => $product->barcode,
            'name' => $product->name,
        ];

        try {
            Http::timeout(3)->post(rtrim($url, '/') . '/api/internal/products/delete', $payload);
        } catch (\Exception $e) {
            Log::warning('InMarketplace Sync: Failed to delete product ' . $product->id . ': ' . $e->getMessage());
        }
    }

    /**
     * Sync stock level to InMarketplace
     */
    public static function syncStock(Product $product, $variant = null, $quantity = 0)
    {
        $tenant = $product->tenant;
        if (!self::shouldSync($tenant)) {
            return;
        }

        $url = self::getInMarketplaceUrl($tenant);

        $sku = $variant ? $variant->sku : $product->sku;
        $barcode = $variant ? $variant->barcode : $product->barcode;

        $payload = [
            'tenant_id' => $tenant->id,
            'sku' => $sku,
            'barcode' => $barcode,
            'quantity' => (float)$quantity,
        ];

        try {
            Http::timeout(3)->post(rtrim($url, '/') . '/api/internal/stock/sync', $payload);
        } catch (\Exception $e) {
            Log::warning('InMarketplace Sync: Failed to sync stock for ' . ($variant ? 'variant ' . $variant->id : 'product ' . $product->id) . ': ' . $e->getMessage());
        }
    }

    /**
     * Sync price to InMarketplace
     */
    public static function syncPrice(Product $product, $variant = null, $basePrice = 0, $sellPrice = 0)
    {
        $tenant = $product->tenant;
        if (!self::shouldSync($tenant)) {
            return;
        }

        $url = self::getInMarketplaceUrl($tenant);

        $sku = $variant ? $variant->sku : $product->sku;
        $barcode = $variant ? $variant->barcode : $product->barcode;

        $payload = [
            'tenant_id' => $tenant->id,
            'sku' => $sku,
            'barcode' => $barcode,
            'base_price' => (float)$basePrice,
            'sell_price' => (float)$sellPrice,
        ];

        try {
            Http::timeout(3)->post(rtrim($url, '/') . '/api/internal/price/sync', $payload);
        } catch (\Exception $e) {
            Log::warning('InMarketplace Sync: Failed to sync price for ' . ($variant ? 'variant ' . $variant->id : 'product ' . $product->id) . ': ' . $e->getMessage());
        }
    }

    /**
     * Sync all products of a tenant to InMarketplace
     */
    public static function syncAllProducts($tenant)
    {
        if (!self::shouldSync($tenant)) {
            return 0;
        }

        $products = Product::where('tenant_id', $tenant->id)->get();
        $successCount = 0;
        foreach ($products as $product) {
            self::syncProduct($product);
            $successCount++;
        }
        return $successCount;
    }
}
