<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\{Product, Category, Supplier, Unit, Stock, ProductVariant};
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class ProductController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            $hasAccess = is_array($user->custom_permissions) && (
                in_array('product_view', $user->custom_permissions) ||
                in_array('pos_access', $user->custom_permissions) ||
                in_array('inventory_view', $user->custom_permissions) ||
                in_array('opname_view', $user->custom_permissions)
            );
            if (!$hasAccess) {
                return response()->json(['message' => 'Anda tidak memiliki akses ke menu produk.'], 403);
            }
        }

        $tenantId = $request->user()->tenant_id;
        $branchId = $request->user()->branch_id;

        $branchIdFilter = $request->branch_id ?? $branchId;
        $products = Product::with(['category', 'unit', 'supplier', 'variants'])
            ->where('tenant_id', $tenantId)
            ->when($request->search, fn($q) => $q->search($request->search))
            ->when($request->category_id, fn($q) => $q->where('category_id', $request->category_id))
            ->when($request->supplier_id, fn($q) => $q->where('supplier_id', $request->supplier_id))
            ->when($request->is_active !== null, fn($q) => $q->where('is_active', $request->boolean('is_active')))
            ->when($request->with_stock, function ($q) use ($branchIdFilter) {
                // Load semua baris stok (semua varian); jika branch dipilih, filter per branch
                $q->with(['stocks' => function ($s) use ($branchIdFilter) {
                    if ($branchIdFilter) {
                        $s->where('branch_id', $branchIdFilter);
                    }
                }]);
            })
            ->latest()->paginate($request->per_page ?? 20);

        return response()->json($products);
    }

    public function store(Request $request)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('product_create', $user->custom_permissions)) {
                return response()->json(['message' => 'Anda tidak memiliki akses untuk menambah produk.'], 403);
            }
        }

        $tenantId = $request->user()->tenant_id;
        
        $tenant = \App\Models\Tenant::find($tenantId);
        $sub = $tenant->activeSubscription()->with('plan')->first();
        
        $max = 100; // Default fallback for starter / no subscription
        if ($sub && $sub->plan) {
            $max = $sub->plan->max_products;
        } else {
            $starterPlan = \App\Models\SubscriptionPlan::where('slug', 'starter')->first();
            if ($starterPlan) {
                $max = $starterPlan->max_products;
            }
        }

        $count = Product::where('tenant_id', $tenantId)->count();
        if ($count >= $max) {
            return response()->json(['message' => "Limitasi paket terlampaui. Maksimal master produk Anda adalah {$max}."], 422);
        }

        if (!$this->checkBundlingLimit($request)) {
            return response()->json(['message' => 'Fitur produk bundling tidak tersedia pada paket lisensi Anda. Silakan upgrade lisensi Anda.'], 422);
        }

        $data = $request->validate([
            'name'                 => 'required|string|max:200',
            'barcode'              => 'nullable|string|max:50',
            'sku'                  => 'nullable|string|max:50',
            'category_id'          => 'nullable|exists:categories,id',
            'supplier_id'          => 'nullable|exists:suppliers,id',
            'unit_id'              => 'nullable|exists:units,id',
            'description'          => 'nullable|string',
            'base_price'           => 'required|numeric|min:0',
            'sell_price'           => 'required|numeric|min:0',
            'min_sell_price'       => 'nullable|numeric|min:0',
            'wholesale_price'      => 'nullable|numeric|min:0',
            'wholesale_min_qty'    => 'nullable|integer|min:0',
            'tax_rate'             => 'nullable|numeric|min:0|max:100',
            'tax_type'             => 'nullable|in:inclusive,exclusive,none',
            'track_stock'          => 'boolean',
            'allow_negative_stock' => 'boolean',
            'min_stock_alert'      => 'nullable|integer|min:0',
            'is_active'            => 'boolean',
            'is_bundle'            => 'boolean',
            'is_service'           => 'boolean',
            'initial_stock'        => 'nullable|numeric|min:0',
            'branch_id'            => 'nullable|exists:branches,id',
            'expiry_date'          => 'nullable|date',
            'variants'                  => 'nullable|array',
            'variants.*.name'           => 'required_with:variants|string',
            'variants.*.value'          => 'required_with:variants|string',
            'variants.*.barcode'        => 'nullable|string',
            'variants.*.base_price'     => 'nullable|numeric|min:0',
            'variants.*.sell_price'     => 'nullable|numeric|min:0',
            'variants.*.additional_price' => 'nullable|numeric',
            'variants.*.track_stock'    => 'nullable',
            'variants.*.initial_stock'  => 'nullable|numeric|min:0',
            'bundle_items'              => 'nullable|array',
            'bundle_items.*.child_product_id' => 'required_with:bundle_items|exists:products,id',
            'bundle_items.*.child_variant_id' => 'nullable|exists:product_variants,id',
            'bundle_items.*.quantity'   => 'required_with:bundle_items|numeric|min:0.01',
        ]);

        return DB::transaction(function () use ($data, $tenantId, $request) {
            // Handle image upload
            if ($request->hasFile('image')) {
                $data['image'] = $this->compressAndStoreProductImage($request->file('image'), 'products/' . $tenantId);
            }

            // Extract bundle items from data to avoid mass assignment issue on Product model
            $bundleItems = $data['bundle_items'] ?? null;
            if (isset($data['bundle_items'])) {
                unset($data['bundle_items']);
            }

            $product = Product::create(array_merge($data, ['tenant_id' => $tenantId]));

            if (!empty($product->is_bundle)) {
                // Bundles do not track physical stock directly
                $product->update(['track_stock' => false]);
                
                if (!empty($bundleItems)) {
                    foreach ($bundleItems as $item) {
                        $product->bundleComponents()->create([
                            'tenant_id'        => $tenantId,
                            'child_product_id' => $item['child_product_id'],
                            'child_variant_id' => $item['child_variant_id'] ?? null,
                            'quantity'         => $item['quantity'],
                        ]);
                    }
                }
            }

            // Buat variants jika ada (hanya jika produk bukan bundle)
            $branchId = $data['branch_id'] ?? $request->user()->branch_id;
            if (!empty($data['variants']) && empty($product->is_bundle)) {
                foreach ($data['variants'] as $variantData) {
                    // Pisahkan field DB dari field non-DB (initial_stock)
                    $variantDbData = [
                        'name'             => $variantData['name'],
                        'value'            => $variantData['value'],
                        'barcode'          => $variantData['barcode'] ?? null,
                        'base_price'       => $variantData['base_price'] ?? 0,
                        'sell_price'       => $variantData['sell_price'] ?? 0,
                        'additional_price' => $variantData['additional_price'] ?? 0,
                        'track_stock'      => filter_var($variantData['track_stock'] ?? false, FILTER_VALIDATE_BOOLEAN),
                    ];
                    $variant = $product->variants()->create($variantDbData);

                    // Inisialisasi stok varian jika diminta
                    $initStock = (float)($variantData['initial_stock'] ?? 0);
                    if ($variantDbData['track_stock'] && $initStock > 0 && $branchId) {
                        Stock::create([
                            'product_id' => $product->id,
                            'variant_id' => $variant->id,
                            'branch_id'  => $branchId,
                            'quantity'   => $initStock,
                            'min_stock'  => 0,
                        ]);
                        \App\Models\StockMutation::create([
                            'product_id'      => $product->id,
                            'branch_id'       => $branchId,
                            'user_id'         => $request->user()->id,
                            'stock_batch_id'  => null,
                            'type'            => 'initial',
                            'quantity'        => $initStock,
                            'quantity_before' => 0,
                            'quantity_after'  => $initStock,
                            'base_price'      => $variantDbData['base_price'] > 0 ? $variantDbData['base_price'] : $data['base_price'],
                            'notes'           => "Stok awal varian: {$variant->name} - {$variant->value}",
                        ]);
                    }
                }
            }

            // Inisialisasi stok awal produk (hanya jika produk tidak punya varian yang track_stock dan bukan bundle)
            $hasVariantStock = !empty($data['variants']) && collect($data['variants'])->where('track_stock', true)->isNotEmpty();
            if (!$hasVariantStock && $product->track_stock && empty($product->is_bundle)) {
                if ($branchId) {
                    $initStock = isset($data['initial_stock']) ? $data['initial_stock'] : 0;
                    Stock::create([
                        'product_id' => $product->id,
                        'variant_id' => null,
                        'branch_id'  => $branchId,
                        'quantity'   => $initStock,
                        'min_stock'  => $data['min_stock_alert'] ?? 0,
                    ]);

                    if ($initStock > 0) {
                        \App\Models\StockMutation::create([
                            'product_id'      => $product->id,
                            'branch_id'       => $branchId,
                            'user_id'         => $request->user()->id,
                            'type'            => 'initial',
                            'quantity'        => $initStock,
                            'quantity_before' => 0,
                            'quantity_after'  => $initStock,
                            'base_price'      => $data['base_price'],
                            'notes'           => 'Stok awal',
                        ]);
                    }
                }
            }

            return response()->json([
                'message' => 'Produk berhasil dibuat.',
                'product' => $product->load(['category', 'unit', 'variants', 'stocks'])
            ], 201);
        });
    }

    public function show(Request $request, Product $product)
    {
        $this->authorizeTenant($request, $product->tenant_id);
        return response()->json($product->load([
            'category', 'supplier', 'unit', 'variants', 'stocks',
            'bundleComponents.childProduct', 'bundleComponents.childVariant'
        ]));
    }

    public function update(Request $request, Product $product)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('product_edit', $user->custom_permissions)) {
                return response()->json(['message' => 'Anda tidak memiliki akses untuk mengubah produk.'], 403);
            }
        }

        $this->authorizeTenant($request, $product->tenant_id);

        if (!$this->checkBundlingLimit($request)) {
            return response()->json(['message' => 'Fitur produk bundling tidak tersedia pada paket lisensi Anda. Silakan upgrade lisensi Anda.'], 422);
        }

        $data = $request->validate([
            'name'           => 'sometimes|string|max:200',
            'barcode'        => 'nullable|string|max:50',
            'sku'            => 'nullable|string|max:50',
            'category_id'    => 'nullable|exists:categories,id',
            'supplier_id'    => 'nullable|exists:suppliers,id',
            'unit_id'        => 'nullable|exists:units,id',
            'base_price'     => 'sometimes|numeric|min:0',
            'sell_price'     => 'sometimes|numeric|min:0',
            'min_sell_price'    => 'nullable|numeric|min:0',
            'wholesale_price'   => 'nullable|numeric|min:0',
            'wholesale_min_qty' => 'nullable|integer|min:0',
            'tax_rate'          => 'nullable|numeric|min:0|max:100',
            'tax_type'          => 'nullable|in:inclusive,exclusive,none',
            'is_active'         => 'boolean',
            'is_bundle'         => 'boolean',
            'min_stock_alert'   => 'nullable|integer|min:0',
            'description'       => 'nullable|string',
            'branch_id'         => 'nullable|exists:branches,id',
            'expiry_date'    => 'nullable|date',
            'variants'                    => 'nullable|array',
            'variants.*.id'               => 'nullable|exists:product_variants,id',
            'variants.*.name'             => 'required_with:variants|string',
            'variants.*.value'            => 'required_with:variants|string',
            'variants.*.barcode'          => 'nullable|string',
            'variants.*.base_price'       => 'nullable|numeric|min:0',
            'variants.*.sell_price'       => 'nullable|numeric|min:0',
            'variants.*.additional_price' => 'nullable|numeric',
            'variants.*.track_stock'      => 'nullable',
            'variants.*.initial_stock'    => 'nullable|numeric|min:0',
            'bundle_items'              => 'nullable|array',
            'bundle_items.*.child_product_id' => 'required_with:bundle_items|exists:products,id',
            'bundle_items.*.child_variant_id' => 'nullable|exists:product_variants,id',
            'bundle_items.*.quantity'   => 'required_with:bundle_items|numeric|min:0.01',
        ]);

        if ($request->hasFile('image')) {
            $data['image'] = $this->compressAndStoreProductImage($request->file('image'), 'products/' . $product->tenant_id);
        }

        // Simpan branch_id untuk inisialisasi stok varian baru jika dibutuhkan
        $variantBranchId = $data['branch_id'] ?? $request->user()->branch_id;

        // Jika branch_id berubah, pindahkan semua record stok ke branch baru (hanya jika branch_id bernilai valid)
        if (!empty($data['branch_id']) && $data['branch_id'] !== 'undefined' && $data['branch_id'] !== 'null') {
            $newBranchId = $data['branch_id'];
            $hasStocks = \App\Models\Stock::where('product_id', $product->id)->exists();
            if ($hasStocks) {
                \App\Models\Stock::where('product_id', $product->id)
                    ->update(['branch_id' => $newBranchId]);
            } else {
                $variants = $product->variants;
                if ($variants && $variants->isNotEmpty()) {
                    foreach ($variants as $variant) {
                        \App\Models\Stock::create([
                            'product_id' => $product->id,
                            'variant_id' => $variant->id,
                            'branch_id'  => $newBranchId,
                            'quantity'   => 0,
                            'min_stock'  => 0,
                        ]);
                    }
                } else {
                    \App\Models\Stock::create([
                        'product_id' => $product->id,
                        'variant_id' => null,
                        'branch_id'  => $newBranchId,
                        'quantity'   => 0,
                        'min_stock'  => 0,
                    ]);
                }
            }
        }
        if (isset($data['branch_id'])) {
            unset($data['branch_id']); // branch_id bukan kolom di products
        }

        return DB::transaction(function () use ($product, $data, $variantBranchId, $request) {
            $bundleItems = $data['bundle_items'] ?? null;
            $hasBundleItemsKey = array_key_exists('bundle_items', $data);
            if ($hasBundleItemsKey) {
                unset($data['bundle_items']);
            }

            // Update variants jika ada (hanya jika produk bukan bundle)
            $isBundle = isset($data['is_bundle']) ? (bool)$data['is_bundle'] : (bool)$product->is_bundle;
            
            if (isset($data['variants']) && !$isBundle) {
                $keepVariantIds = [];
                foreach ($data['variants'] as $variantData) {
                    $variantDbData = [
                        'name'             => $variantData['name'],
                        'value'            => $variantData['value'],
                        'barcode'          => $variantData['barcode'] ?? null,
                        'base_price'       => $variantData['base_price'] ?? 0,
                        'sell_price'       => $variantData['sell_price'] ?? 0,
                        'additional_price' => $variantData['additional_price'] ?? 0,
                        'track_stock'      => filter_var($variantData['track_stock'] ?? false, FILTER_VALIDATE_BOOLEAN),
                    ];
                    
                    if (!empty($variantData['id'])) {
                        $variant = $product->variants()->find($variantData['id']);
                        if ($variant) {
                            $variant->update($variantDbData);
                            $keepVariantIds[] = $variant->id;
                        }
                    } else {
                        $variant = $product->variants()->create($variantDbData);
                        $keepVariantIds[] = $variant->id;

                        // Inisialisasi stok varian baru jika diminta
                        $initStock = (float)($variantData['initial_stock'] ?? 0);
                        if ($variantDbData['track_stock'] && $initStock > 0 && $variantBranchId) {
                            Stock::create([
                                'product_id' => $product->id,
                                'variant_id' => $variant->id,
                                'branch_id'  => $variantBranchId,
                                'quantity'   => $initStock,
                                'min_stock'  => 0,
                            ]);
                            \App\Models\StockMutation::create([
                                'product_id'      => $product->id,
                                'branch_id'       => $variantBranchId,
                                'user_id'         => $request->user()->id,
                                'stock_batch_id'  => null,
                                'type'            => 'initial',
                                'quantity'        => $initStock,
                                'quantity_before' => 0,
                                'quantity_after'  => $initStock,
                                'base_price'      => $variantDbData['base_price'] > 0 ? $variantDbData['base_price'] : ($data['base_price'] ?? $product->base_price),
                                'notes'           => "Stok awal varian baru: {$variant->name} - {$variant->value}",
                            ]);
                        }
                    }
                }
                // Hapus varian yang tidak dipertahankan
                $product->variants()->whereNotIn('id', $keepVariantIds)->delete();
            }

            unset($data['variants']);
            
            if ($isBundle) {
                // Bundles do not track physical stock directly
                $data['track_stock'] = false;
                // Delete all variants if product becomes a bundle
                $product->variants()->delete();
                $product->stocks()->delete();
            }

            $product->update($data);

            // Sync bundle items
            if ($isBundle && $hasBundleItemsKey) {
                $product->bundleComponents()->delete();
                if (!empty($bundleItems)) {
                    foreach ($bundleItems as $item) {
                        $product->bundleComponents()->create([
                            'tenant_id'        => $product->tenant_id,
                            'child_product_id' => $item['child_product_id'],
                            'child_variant_id' => $item['child_variant_id'] ?? null,
                            'quantity'         => $item['quantity'],
                        ]);
                    }
                }
            } elseif (!$isBundle) {
                // If it is no longer a bundle, clear components
                $product->bundleComponents()->delete();
            }

            return response()->json([
                'message' => 'Produk diperbarui.',
                'product' => $product->load([
                    'category', 'unit', 'variants', 'stocks',
                    'bundleComponents.childProduct', 'bundleComponents.childVariant'
                ])
            ]);
        });
    }

    public function destroy(Request $request, Product $product)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('product_delete', $user->custom_permissions)) {
                return response()->json(['message' => 'Anda tidak memiliki akses untuk menghapus produk.'], 403);
            }
        }

        $this->authorizeTenant($request, $product->tenant_id);
        $product->delete();
        return response()->json(['message' => 'Produk dihapus.']);
    }

    public function bulkDestroy(Request $request)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('product_delete', $user->custom_permissions)) {
                return response()->json(['message' => 'Anda tidak memiliki akses untuk menghapus produk.'], 403);
            }
        }

        $request->validate([
            'ids' => 'required|array',
            'ids.*' => 'integer|exists:products,id',
        ]);

        $tenantId = $request->user()->tenant_id;
        $ids = $request->input('ids');

        // Check if any product belongs to another tenant
        $count = Product::whereIn('id', $ids)
            ->where('tenant_id', $tenantId)
            ->count();

        if ($count !== count($ids) && !$request->user()->hasRole('super_admin')) {
            abort(403, 'Unauthorized');
        }

        Product::whereIn('id', $ids)->delete();

        return response()->json(['message' => 'Produk terpilih berhasil dihapus.']);
    }

    public function search(Request $request)
    {
        $user     = $request->user();
        $tenantId = $user->tenant_id;
        $branchId = $user->branch_id ?? $request->branch_id;

        // Fallback: kasir yang dibuat via modul Employee mungkin tidak punya tenant_id di tabel users
        if (!$tenantId) {
            $employee = \App\Models\Employee::where('user_id', $user->id)->first();
            $tenantId = $employee?->tenant_id;
            if (!$branchId) {
                $branchId = $employee?->branch_id;
            }
        }

        if (!$tenantId) {
            return response()->json([]);
        }

        $query = $request->q ?? $request->search ?? '';

        $products = Product::with(['unit', 'variants', 'stocks' => fn($q) => $q->where('branch_id', $branchId)])
            ->where('tenant_id', $tenantId)
            ->where('is_active', true)
            ->when($request->category_id, fn($q) => $q->where('category_id', $request->category_id))
            ->search($query)
            ->limit(40)->get()
            ->map(function ($p) use ($branchId) {
                $hasVariants = $p->variants->isNotEmpty();
                return [
                    'id'             => $p->id,
                    'barcode'        => $p->barcode,
                    'sku'            => $p->sku,
                    'name'           => $p->name,
                    'category_id'    => $p->category_id,
                    'sell_price'     => $p->sell_price,
                    'base_price'     => $p->base_price,
                    'wholesale_price'=> $p->wholesale_price,
                    'wholesale_min_qty' => $p->wholesale_min_qty,
                    'tax_rate'       => $p->tax_rate,
                    'tax_type'       => $p->tax_type,
                    'unit'           => $p->unit?->abbreviation,
                    'stock_quantity' => ($p->is_bundle || $p->track_stock) ? $p->getStockForBranch($branchId) : null,
                    'has_variants'   => $hasVariants,
                    'variants'       => $hasVariants ? $p->getVariantStocksForBranch($branchId) : [],
                    'image'          => $p->image,
                    'tiktok_product_id' => $p->tiktok_product_id,
                    'tiktok_sku_id'     => $p->tiktok_sku_id,
                    'is_bundle'      => (bool)$p->is_bundle,
                ];
            });

        return response()->json($products);
    }

    public function importExcel(Request $request)
    {
        $request->validate(['file' => 'required|file|mimes:xlsx,csv']);
        // TODO: implement Excel import using Maatwebsite\Excel
        return response()->json(['message' => 'Import berhasil.']);
    }

    public function checkSku(Request $request)
    {
        $sku = trim($request->input('sku', ''));
        if (!$sku) {
            return response()->json(['available' => true]);
        }

        $tenantId  = $request->user()->tenant_id;
        $excludeId = $request->input('exclude_id');

        $query = Product::where('tenant_id', $tenantId)
            ->where('sku', $sku);

        if ($excludeId) {
            $query->where('id', '!=', $excludeId);
        }

        $existing = $query->select('id', 'name', 'sku')->first();

        if ($existing) {
            return response()->json([
                'available' => false,
                'product'   => $existing,
            ]);
        }

        return response()->json(['available' => true]);
    }

    public function globalSuggestions(Request $request)
    {
        $search = trim($request->query('search', ''));
        if (strlen($search) < 2) {
            return response()->json([]);
        }

        // Query unique products globally by name
        $products = Product::with(['category', 'unit'])
            ->where(function($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('barcode', 'like', "%{$search}%")
                  ->orWhere('sku', 'like', "%{$search}%");
            })
            ->select('name', 'barcode', 'sku', 'description', 'base_price', 'sell_price', 'unit_id', 'category_id', 'image')
            ->get()
            ->unique('name')
            ->values()
            ->take(15);

        return response()->json($products);
    }

    protected function authorizeTenant(Request $request, int $tenantId): void
    {
        if ($request->user()->tenant_id !== $tenantId && !$request->user()->hasRole('super_admin')) {
            abort(403, 'Unauthorized');
        }
    }

    private function checkBundlingLimit(Request $request)
    {
        $isBundle = $request->boolean('is_bundle');
        if ($isBundle) {
            $tenantId = $request->user()->tenant_id;
            $tenant = \App\Models\Tenant::find($tenantId);
            $sub = $tenant->activeSubscription()->with('plan')->first();
            
            $hasBundling = false;
            if ($sub && $sub->plan) {
                $hasBundling = (bool) $sub->plan->has_product_bundling;
            } else {
                $starterPlan = \App\Models\SubscriptionPlan::where('slug', 'starter')->first();
                if ($starterPlan) {
                    $hasBundling = (bool) $starterPlan->has_product_bundling;
                }
            }
            if (!$hasBundling) {
                return false;
            }
        }
        return true;
    }

    public function aiScanProduct(Request $request)
    {
        $user = $request->user();
        $apiKey = \App\Models\SystemSetting::getVal('gemini_api_key') ?: env('GEMINI_API_KEY');

        if (!$apiKey) {
            return response()->json([
                'message' => 'Kunci Gemini API belum dikonfigurasi di SuperAdmin. Silakan hubungi administrator.'
            ], 422);
        }

        if (!$request->hasFile('image')) {
            return response()->json([
                'message' => 'Gambar produk diperlukan untuk pemindaian.'
            ], 422);
        }

        // ── Quota check ───────────────────────────────────────────────────────
        $tenantId = $user?->tenant_id;
        if (!$tenantId && $user) {
            $employee = \App\Models\Employee::where('user_id', $user->id)->first();
            $tenantId = $employee?->tenant_id;
        }
        $subscription = \App\Models\TenantSubscription::with('plan')
            ->where('tenant_id', $tenantId)
            ->where('status', 'active')
            ->orderByDesc('created_at')
            ->first();

        if (!$subscription || !$subscription->plan) {
            return response()->json([
                'message' => 'Fitur AI Scan memerlukan paket berlangganan aktif.'
            ], 403);
        }

        $plan = $subscription->plan;

        // has_ai_product_scan must be enabled on the plan (separate from has_ai_analyst/report analysis)
        if (!$plan->has_ai_product_scan) {
            return response()->json([
                'message' => 'Fitur AI Deteksi Produk tidak tersedia di paket Anda. Silakan upgrade paket untuk menggunakan fitur ini.'
            ], 403);
        }

        $maxScans = (int) ($plan->max_ai_scan_monthly ?? 0);

        // -1 means unlimited — skip quota check
        if ($maxScans !== -1) {
            if ($maxScans === 0) {
                return response()->json([
                    'message' => 'Paket Anda tidak memiliki kuota AI Scan. Silakan upgrade paket.'
                ], 403);
            }

            // Auto-reset quota every 30 days
            $resetAt = $subscription->ai_scan_reset_at;
            if (!$resetAt || now()->greaterThan($resetAt)) {
                $subscription->update([
                    'ai_scan_used'     => 0,
                    'ai_scan_reset_at' => now()->addDays(30),
                ]);
                $subscription->refresh();
            }

            $used = (int) ($subscription->ai_scan_used ?? 0);
            if ($used >= $maxScans) {
                return response()->json([
                    'message'   => "Kuota AI Scan Anda sudah habis ({$used}/{$maxScans} scan). Kuota akan direset pada " . $subscription->ai_scan_reset_at?->format('d M Y') . '. Silakan upgrade paket untuk kuota lebih banyak.',
                    'quota'     => ['used' => $used, 'max' => $maxScans, 'remaining' => 0],
                ], 429);
            }
        }
        // ── End quota check ───────────────────────────────────────────────────

        try {
            $file = $request->file('image');
            $base64 = base64_encode(file_get_contents($file->getRealPath()));

            $models = ['gemini-3.6-flash', 'gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-flash-latest'];
            $client = new \GuzzleHttp\Client();
            $response = null;
            $lastException = null;

            $promptText = <<<'PROMPT'
Kamu adalah sistem identifikasi produk ritel yang sangat akurat untuk toko di Indonesia.

LANGKAH 1 - PERIKSA KELAYAKAN FOTO:
Sebelum mengidentifikasi, periksa apakah foto menunjukkan sisi yang dapat diidentifikasi:
- Jika foto menampilkan PERINGATAN KESEHATAN (gambar seram/merokok membunuhmu/dll), BAGIAN BELAKANG kemasan tanpa merek, foto buram, atau objek bukan produk ritel → kembalikan: {"cannot_identify": true, "reason": "Foto menampilkan sisi belakang kemasan atau peringatan kesehatan. Silakan foto sisi depan/samping yang tertera nama merek produk."}
- Jika foto JELAS menampilkan merek/nama produk → lanjutkan ke Langkah 2.

LANGKAH 2 - IDENTIFIKASI PRODUK (hanya jika foto layak):
ATURAN KETAT:
1. BACA ANGKA DENGAN SEKSAMA - Angka pada kemasan (isi, volume, berat, varian) HARUS tepat sesuai yang tertera. Jangan pernah menebak atau mengasumsikan angka.
2. Perhatikan detail kecil: "12" berbeda dari "16", "240ml" berbeda dari "250ml".
3. Jika ada tulisan "isi 12", "12 batang", "12s", "pack of 12" - angka ini WAJIB masuk ke nama produk.
4. Baca merek, sub-merek, varian, dan jumlah isi secara lengkap.

Langkah analisis:
1. Identifikasi merek utama yang tercetak paling besar/jelas
2. Baca varian/tipe (Mild, Light, Original, dll)
3. Baca JUMLAH ISI yang tercetak (batang, pcs, ml, gram, dll) - ini sangat penting
4. Gabungkan menjadi nama produk lengkap

CONTOH BENAR:
- Bungkus rokok bertuliskan "Surya 12": name = "Surya 12"
- Bungkus rokok bertuliskan "Djarum Super 12": name = "Djarum Super 12"
- Botol minuman "Teh Botol Sosro 450ml": name = "Teh Botol Sosro 450ml"
- Mie instan "Indomie Goreng Spesial 85g": name = "Indomie Goreng Spesial 85g"

Hasilkan HANYA JSON (tanpa teks lain). Jika produk teridentifikasi:
{
  "name": "nama produk lengkap dan spesifik sesuai kemasan",
  "base_price": perkiraan_harga_beli_modal_rata_rata_di_indonesia_angka_saja,
  "sell_price": perkiraan_harga_jual_eceran_rata_rata_di_indonesia_angka_saja,
  "category": "nama kategori produk yang sesuai (contoh: Rokok, Minuman, Makanan Ringan, dll)",
  "unit": "satuan terkecil penjualan (bungkus/pcs/botol/sachet/pack/kg/liter/dll)"
}
PROMPT;

            foreach ($models as $model) {
                // Retry up to 2 times for each model if experiencing 503 / high demand / 429
                for ($attempt = 1; $attempt <= 2; $attempt++) {
                    try {
                        $res = $client->post("https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent?key=" . $apiKey, [
                            'headers' => [
                                'Content-Type' => 'application/json',
                            ],
                            'json' => [
                                'contents' => [
                                    [
                                        'parts' => [
                                            ['text' => $promptText],
                                            [
                                                'inlineData' => [
                                                    'mimeType' => $file->getClientMimeType() ?: 'image/jpeg',
                                                    'data' => $base64
                                                ]
                                            ]
                                        ]
                                    ]
                                ],
                                'generationConfig' => [
                                    'responseMimeType' => 'application/json'
                                ]
                            ],
                            'timeout' => 30,
                        ]);

                        if ($res && $res->getStatusCode() === 200) {
                            $response = $res;
                            break 2; // Success! Break model and retry loop
                        }
                    } catch (\Exception $e) {
                        $lastException = $e;
                        $errMessage = $e->getMessage();
                        \Illuminate\Support\Facades\Log::warning("Gemini AI Scan model {$model} attempt {$attempt} failed: " . $errMessage);

                        if (str_contains($errMessage, '503') || str_contains($errMessage, '429') || str_contains(strtolower($errMessage), 'demand') || str_contains(strtolower($errMessage), 'busy')) {
                            usleep(800000); // 800ms wait
                        } else {
                            break;
                        }
                    }
                }
            }

            if (!$response) {
                throw $lastException ?? new \Exception('Gagal menghubungi layanan Gemini AI.');
            }

            $result = json_decode($response->getBody()->getContents(), true);
            $content = $result['candidates'][0]['content']['parts'][0]['text'] ?? null;

            if (!$content) {
                return response()->json(['message' => 'Respons Gemini kosong.'], 500);
            }

            $parsedData = $this->parseGeminiJson($content);
            \Illuminate\Support\Facades\Log::info('Gemini AI Scan Result:', $parsedData ?? ['raw' => $content]);

            if (!$parsedData) {
                return response()->json([
                    'message' => 'Gagal membaca format JSON hasil AI Scan.',
                    'raw'     => $content
                ], 422);
            }

            // Handle unidentifiable image (e.g., back of cigarette pack with health warnings)
            if (!empty($parsedData['cannot_identify'])) {
                $reason = $parsedData['reason'] ?? 'Foto tidak dapat diidentifikasi. Silakan foto sisi depan kemasan yang menampilkan nama merek produk.';
                return response()->json(['message' => $reason], 422);
            }

            // Increment usage quota (skip if unlimited)
            $quotaInfo = null;
            if (isset($maxScans) && $maxScans !== -1) {
                $subscription->increment('ai_scan_used');
                $newUsed = $subscription->ai_scan_used + 1; // after increment
                $quotaInfo = [
                    'used'      => $newUsed,
                    'max'       => $maxScans,
                    'remaining' => max(0, $maxScans - $newUsed),
                    'reset_at'  => $subscription->ai_scan_reset_at?->format('d M Y'),
                ];
            } elseif (isset($maxScans) && $maxScans === -1) {
                $quotaInfo = ['used' => null, 'max' => -1, 'remaining' => -1, 'reset_at' => null];
            }

            // Log AI Usage for analytics
            $productName = $parsedData['name'] ?? 'Foto Produk';
            \App\Models\AiUsageLog::logUsage('ai_scan', 'Pemindai Produk AI', $user, "Scan Produk: {$productName}");

            return response()->json([
                'data'  => $parsedData,
                'quota' => $quotaInfo,
            ]);

        } catch (\Exception $e) {
            $errMsg = $e->getMessage();
            \Illuminate\Support\Facades\Log::error('Gemini Product Scan Error: ' . $errMsg);

            if (str_contains($errMsg, '503') || str_contains(strtolower($errMsg), 'demand') || str_contains(strtolower($errMsg), 'unavailable') || str_contains(strtolower($errMsg), 'busy')) {
                return response()->json([
                    'message' => 'Layanan Google Gemini sedang mengalami lonjakan trafik (503 Service Unavailable). Silakan coba lagi dalam beberapa saat.'
                ], 503);
            }

            return response()->json([
                'message' => 'Gagal memproses pemindaian gambar dengan Gemini AI: ' . $errMsg
            ], 500);
        }
    }

        private function parseGeminiJson(?string $content): ?array
    {
        if (!$content) {
            return null;
        }

        // 1. Direct json_decode
        $data = json_decode($content, true);
        if (is_array($data)) {
            return $data;
        }

        // 2. Strip markdown code fences (```json ... ```)
        $clean = preg_replace('/```(?:json)?\s*(.*?)\s*```/s', '$1', trim($content));
        $data = json_decode($clean, true);
        if (is_array($data)) {
            return $data;
        }

        // 3. Extract JSON object between first '{' and matching '}' by trimming extra trailing characters
        $firstBrace = strpos($content, '{');
        if ($firstBrace !== false) {
            $sub = substr($content, $firstBrace);
            for ($i = strlen($sub); $i > 0; $i--) {
                if ($sub[$i - 1] === '}') {
                    $candidate = substr($sub, 0, $i);
                    $data = json_decode($candidate, true);
                    if (is_array($data)) {
                        return $data;
                    }
                }
            }
        }

        return null;
    }

    /**
     * Kompres dan simpan gambar produk secara aman.
     * Mengakomodasi Intervention Image v2, v3/v4, serta fallback ke Storage::store().
     */
    private function compressAndStoreProductImage($file, $folder)
    {
        try {
            \Illuminate\Support\Facades\Storage::disk('public')->makeDirectory($folder);
            $filename = uniqid() . '.webp';
            $path = $folder . '/' . $filename;
            $realPath = $file->getRealPath();

            // 1. Coba Intervention Image v3/v4
            if (class_exists('\Intervention\Image\ImageManager') && class_exists('\Intervention\Image\Drivers\Gd\Driver')) {
                $manager = new \Intervention\Image\ImageManager(new \Intervention\Image\Drivers\Gd\Driver());
                if (method_exists($manager, 'read')) {
                    $image = $manager->read($realPath);
                    if (method_exists($image, 'width') && $image->width() > 800) {
                        if (method_exists($image, 'scale')) {
                            $image->scale(width: 800);
                        }
                    }
                    if (method_exists($image, 'toWebp')) {
                        $webp = $image->toWebp(75);
                        \Illuminate\Support\Facades\Storage::disk('public')->put($path, (string)$webp);
                        return $path;
                    }
                }
            }

            // 2. Coba Intervention Image v2
            if (class_exists('\Intervention\Image\ImageManager')) {
                $manager = null;
                try {
                    $manager = new \Intervention\Image\ImageManager(['driver' => 'gd']);
                } catch (\Throwable $t1) {
                    try {
                        $manager = new \Intervention\Image\ImageManager('gd');
                    } catch (\Throwable $t2) {}
                }

                if ($manager && method_exists($manager, 'make')) {
                    $image = $manager->make($realPath);
                    if ($image->width() > 800) {
                        $image->resize(800, null, function ($constraint) {
                            $constraint->aspectRatio();
                            $constraint->upsize();
                        });
                    }
                    $webp = $image->encode('webp', 75);
                    \Illuminate\Support\Facades\Storage::disk('public')->put($path, (string)$webp);
                    return $path;
                }
            }

            // Fallback default
            return $file->store($folder, 'public');
        } catch (\Throwable $e) {
            \Log::warning('Intervention image compression failed, falling back to raw upload: ' . $e->getMessage());
            return $file->store($folder, 'public');
        }
    }
}
