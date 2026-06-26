<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Stock;
use App\Models\Branch;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class ProductController extends Controller
{
    /**
     * Helper to verify if tenant is integrated with InKasir
     */
    private function isIntegrated($tenant): bool
    {
        $settings = $tenant->settings;
        if (is_string($settings)) {
            $settings = json_decode($settings, true) ?? [];
        }
        return !empty($settings['is_inkasir_connected']);
    }

    /**
     * GET /api/admin/products
     */
    public function index(Request $request)
    {
        $tenant = $this->resolveTenantAndModule($request);
        $mainBranch = $tenant->mainBranch;
        $branchId = $mainBranch ? $mainBranch->id : null;

        $products = Product::where('tenant_id', $tenant->id)
            ->with(['category', 'variants'])
            ->latest()
            ->get();

        // Attach stock info for dashboard
        foreach ($products as $product) {
            $product->stock = $branchId ? $product->getStockForBranch($branchId) : 0;
        }

        return response()->json([
            'success' => true,
            'is_integrated' => $this->isIntegrated($tenant),
            'products' => $products
        ]);
    }

    /**
     * POST /api/admin/products
     */
    public function store(Request $request)
    {
        $tenant = $this->resolveTenantAndModule($request);

        if ($this->isIntegrated($tenant)) {
            return response()->json([
                'success' => false,
                'message' => 'Produk dikelola melalui InKasir.'
            ], 403);
        }

        $request->validate([
            'name' => 'required|string|max:200',
            'category_id' => 'nullable|integer|exists:categories,id',
            'sku' => 'nullable|string|max:100',
            'barcode' => 'nullable|string|max:100',
            'description' => 'nullable|string',
            'image' => 'nullable|string',
            'base_price' => 'required|numeric|min:0',
            'sell_price' => 'required|numeric|min:0',
            'track_stock' => 'boolean',
            'stock' => 'nullable|numeric|min:0',
        ]);

        try {
            DB::beginTransaction();

            $product = Product::create([
                'tenant_id' => $tenant->id,
                'category_id' => $request->category_id,
                'name' => $request->name,
                'sku' => $request->sku ?: 'SKU-' . strtoupper(Str::random(8)),
                'barcode' => $request->barcode,
                'description' => $request->description,
                'image' => $request->image,
                'base_price' => $request->base_price,
                'sell_price' => $request->sell_price,
                'track_stock' => $request->input('track_stock', true),
                'is_active' => true,
                'product_source' => 'inmarketplace'
            ]);

            // Add stock under Main Branch
            $mainBranch = $tenant->mainBranch;
            if ($mainBranch && $product->track_stock) {
                Stock::create([
                    'product_id' => $product->id,
                    'branch_id' => $mainBranch->id,
                    'quantity' => $request->input('stock', 0),
                    'min_stock' => 0
                ]);
            }

            DB::commit();

            return response()->json([
                'success' => true,
                'message' => 'Produk berhasil ditambahkan.',
                'product' => $product
            ], 201);

        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json([
                'success' => false,
                'message' => 'Gagal menyimpan produk: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * GET /api/admin/products/{id}
     */
    public function show(Request $request, $id)
    {
        $tenant = $this->resolveTenantAndModule($request);
        $mainBranch = $tenant->mainBranch;
        $branchId = $mainBranch ? $mainBranch->id : null;

        $product = Product::where('tenant_id', $tenant->id)
            ->with(['category', 'variants'])
            ->findOrFail($id);

        $product->stock = $branchId ? $product->getStockForBranch($branchId) : 0;

        return response()->json([
            'success' => true,
            'product' => $product
        ]);
    }

    /**
     * PUT /api/admin/products/{id}
     */
    public function update(Request $request, $id)
    {
        $tenant = $this->resolveTenantAndModule($request);
        $product = Product::where('tenant_id', $tenant->id)->findOrFail($id);

        if ($product->isManagedByKasir() || $this->isIntegrated($tenant)) {
            return response()->json([
                'success' => false,
                'message' => 'Produk dikelola melalui InKasir.'
            ], 403);
        }

        $request->validate([
            'name' => 'required|string|max:200',
            'category_id' => 'nullable|integer|exists:categories,id',
            'sku' => 'nullable|string|max:100',
            'barcode' => 'nullable|string|max:100',
            'description' => 'nullable|string',
            'image' => 'nullable|string',
            'base_price' => 'required|numeric|min:0',
            'sell_price' => 'required|numeric|min:0',
            'track_stock' => 'boolean',
            'stock' => 'nullable|numeric|min:0',
        ]);

        try {
            DB::beginTransaction();

            $product->update([
                'category_id' => $request->category_id,
                'name' => $request->name,
                'sku' => $request->sku ?: $product->sku,
                'barcode' => $request->barcode,
                'description' => $request->description,
                'image' => $request->image,
                'base_price' => $request->base_price,
                'sell_price' => $request->sell_price,
                'track_stock' => $request->input('track_stock', $product->track_stock),
            ]);

            // Update stock under Main Branch
            $mainBranch = $tenant->mainBranch;
            if ($mainBranch && $product->track_stock) {
                Stock::updateOrCreate(
                    [
                        'product_id' => $product->id,
                        'branch_id' => $mainBranch->id
                    ],
                    [
                        'quantity' => $request->input('stock', 0)
                    ]
                );
            }

            DB::commit();

            return response()->json([
                'success' => true,
                'message' => 'Produk berhasil diperbarui.',
                'product' => $product
            ]);

        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json([
                'success' => false,
                'message' => 'Gagal memperbarui produk: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * DELETE /api/admin/products/{id}
     */
    public function destroy(Request $request, $id)
    {
        $tenant = $this->resolveTenantAndModule($request);
        $product = Product::where('tenant_id', $tenant->id)->findOrFail($id);

        if ($product->isManagedByKasir() || $this->isIntegrated($tenant)) {
            return response()->json([
                'success' => false,
                'message' => 'Produk dikelola melalui InKasir.'
            ], 403);
        }

        $product->delete();

        return response()->json([
            'success' => true,
            'message' => 'Produk berhasil dihapus.'
        ]);
    }

    /**
     * GET /api/admin/categories
     */
    public function listCategories(Request $request)
    {
        $tenant = $this->resolveTenantAndModule($request);
        $categories = Category::where('tenant_id', $tenant->id)
            ->orderBy('sort_order', 'asc')
            ->get();

        return response()->json([
            'success' => true,
            'is_integrated' => $this->isIntegrated($tenant),
            'categories' => $categories
        ]);
    }

    /**
     * POST /api/admin/categories
     */
    public function storeCategory(Request $request)
    {
        $tenant = $this->resolveTenantAndModule($request);

        if ($this->isIntegrated($tenant)) {
            return response()->json([
                'success' => false,
                'message' => 'Kategori dikelola melalui InKasir.'
            ], 403);
        }

        $request->validate([
            'name' => 'required|string|max:100',
            'description' => 'nullable|string',
        ]);

        $category = Category::create([
            'tenant_id' => $tenant->id,
            'name' => $request->name,
            'slug' => Str::slug($request->name),
            'description' => $request->description,
            'is_active' => true
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Kategori berhasil ditambahkan.',
            'category' => $category
        ], 201);
    }

    /**
     * PUT /api/admin/categories/{id}
     */
    public function updateCategory(Request $request, $id)
    {
        $tenant = $this->resolveTenantAndModule($request);
        $category = Category::where('tenant_id', $tenant->id)->findOrFail($id);

        if ($this->isIntegrated($tenant)) {
            return response()->json([
                'success' => false,
                'message' => 'Kategori dikelola melalui InKasir.'
            ], 403);
        }

        $request->validate([
            'name' => 'required|string|max:100',
            'description' => 'nullable|string',
        ]);

        $category->update([
            'name' => $request->name,
            'slug' => Str::slug($request->name),
            'description' => $request->description,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Kategori berhasil diperbarui.',
            'category' => $category
        ]);
    }

    /**
     * DELETE /api/admin/categories/{id}
     */
    public function destroyCategory(Request $request, $id)
    {
        $tenant = $this->resolveTenantAndModule($request);
        $category = Category::where('tenant_id', $tenant->id)->findOrFail($id);

        if ($this->isIntegrated($tenant)) {
            return response()->json([
                'success' => false,
                'message' => 'Kategori dikelola melalui InKasir.'
            ], 403);
        }

        $category->delete();

        return response()->json([
            'success' => true,
            'message' => 'Kategori berhasil dihapus.'
        ]);
    }
}
