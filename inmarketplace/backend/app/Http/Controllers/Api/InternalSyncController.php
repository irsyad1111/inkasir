<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Tenant;
use App\Models\Category;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Stock;
use App\Models\Branch;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Support\Facades\Log;

class InternalSyncController extends Controller
{
    /**
     * Helper to resolve tenant
     */
    private function getTenant($tenantId)
    {
        return Tenant::find($tenantId);
    }

    /**
     * POST /api/internal/products/sync
     * Sync product created or updated from InKasir
     */
    public function syncProductCreatedOrUpdated(Request $request)
    {
        $tenantId = $request->input('tenant_id');
        $tenant = $this->getTenant($tenantId);

        if (!$tenant) {
            return response()->json([
                'success' => false,
                'message' => 'Tenant not found.'
            ], 404);
        }

        $productPayload = $request->input('product');
        if (!$productPayload) {
            return response()->json([
                'success' => false,
                'message' => 'Product data is required.'
            ], 422);
        }

        try {
            $product = \App\Services\InKasirSyncService::localSyncProduct($tenant, $productPayload);

            return response()->json([
                'success' => true,
                'message' => 'Product synced successfully.',
                'product' => $product->load('variants')
            ]);

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to sync product: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * POST /api/internal/products/delete
     * Soft delete product locally
     */
    public function syncProductDeleted(Request $request)
    {
        $tenantId = $request->input('tenant_id');
        $tenant = $this->getTenant($tenantId);

        if (!$tenant) {
            return response()->json([
                'success' => false,
                'message' => 'Tenant not found.'
            ], 404);
        }

        $sku = $request->input('sku');
        $barcode = $request->input('barcode');
        $name = $request->input('name');

        $product = null;
        if ($sku) {
            $product = Product::where('tenant_id', $tenant->id)->where('sku', $sku)->first();
        }
        if (!$product && $barcode) {
            $product = Product::where('tenant_id', $tenant->id)->where('barcode', $barcode)->first();
        }
        if (!$product && $name) {
            $product = Product::where('tenant_id', $tenant->id)->where('name', $name)->first();
        }

        if ($product) {
            $product->delete();
            return response()->json([
                'success' => true,
                'message' => 'Product deleted successfully.'
            ]);
        }

        return response()->json([
            'success' => false,
            'message' => 'Product not found.'
        ], 404);
    }

    /**
     * POST /api/internal/stock/sync
     * Update stock level at main branch
     */
    public function syncStockUpdated(Request $request)
    {
        $tenantId = $request->input('tenant_id');
        $tenant = $this->getTenant($tenantId);

        if (!$tenant) {
            return response()->json([
                'success' => false,
                'message' => 'Tenant not found.'
            ], 404);
        }

        $sku = $request->input('sku');
        $barcode = $request->input('barcode');
        $quantity = $request->input('quantity', 0);

        $mainBranch = $tenant->mainBranch;
        if (!$mainBranch) {
            return response()->json([
                'success' => false,
                'message' => 'Main branch not found.'
            ], 422);
        }

        // Try to match variant first
        $variant = null;
        if ($sku) {
            $variant = ProductVariant::where('sku', $sku)
                ->whereHas('product', function ($query) use ($tenantId) {
                    $query->where('tenant_id', $tenantId);
                })->first();
        }
        if (!$variant && $barcode) {
            // Check if column exists, otherwise match sku
            try {
                $variant = ProductVariant::where('barcode', $barcode)
                    ->whereHas('product', function ($query) use ($tenantId) {
                        $query->where('tenant_id', $tenantId);
                    })->first();
            } catch (\Exception $e) {
                // Ignore barcode search if column missing
            }
        }

        if ($variant) {
            Stock::updateOrCreate([
                'product_id' => $variant->product_id,
                'branch_id' => $mainBranch->id,
                'variant_id' => $variant->id
            ], [
                'quantity' => $quantity
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Variant stock synced successfully.'
            ]);
        }

        // Match parent product
        $product = null;
        if ($sku) {
            $product = Product::where('tenant_id', $tenantId)->where('sku', $sku)->first();
        }
        if (!$product && $barcode) {
            $product = Product::where('tenant_id', $tenantId)->where('barcode', $barcode)->first();
        }

        if ($product) {
            Stock::updateOrCreate([
                'product_id' => $product->id,
                'branch_id' => $mainBranch->id,
                'variant_id' => null
            ], [
                'quantity' => $quantity
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Product stock synced successfully.'
            ]);
        }

        return response()->json([
            'success' => false,
            'message' => 'Product or variant not found to sync stock.'
        ], 404);
    }

    /**
     * POST /api/internal/price/sync
     * Update product/variant pricing
     */
    public function syncPriceUpdated(Request $request)
    {
        $tenantId = $request->input('tenant_id');
        $tenant = $this->getTenant($tenantId);

        if (!$tenant) {
            return response()->json([
                'success' => false,
                'message' => 'Tenant not found.'
            ], 404);
        }

        $sku = $request->input('sku');
        $barcode = $request->input('barcode');
        $basePrice = $request->input('base_price');
        $sellPrice = $request->input('sell_price');

        // Match variant first
        $variant = null;
        if ($sku) {
            $variant = ProductVariant::where('sku', $sku)
                ->whereHas('product', function ($query) use ($tenantId) {
                    $query->where('tenant_id', $tenantId);
                })->first();
        }
        if (!$variant && $barcode) {
            try {
                $variant = ProductVariant::where('barcode', $barcode)
                    ->whereHas('product', function ($query) use ($tenantId) {
                        $query->where('tenant_id', $tenantId);
                    })->first();
            } catch (\Exception $e) {
                // Ignore
            }
        }

        if ($variant) {
            $variant->update([
                'base_price' => $basePrice ?? $variant->base_price,
                'price' => $sellPrice ?? $variant->price,
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Variant price synced successfully.'
            ]);
        }

        // Match parent product
        $product = null;
        if ($sku) {
            $product = Product::where('tenant_id', $tenantId)->where('sku', $sku)->first();
        }
        if (!$product && $barcode) {
            $product = Product::where('tenant_id', $tenantId)->where('barcode', $barcode)->first();
        }

        if ($product) {
            $product->update([
                'base_price' => $basePrice ?? $product->base_price,
                'sell_price' => $sellPrice ?? $product->sell_price,
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Product price synced successfully.'
            ]);
        }

        return response()->json([
            'success' => false,
            'message' => 'Product or variant not found to sync price.'
        ], 404);
    }
}
