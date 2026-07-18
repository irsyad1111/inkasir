<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Product extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'tenant_id', 'category_id', 'supplier_id', 'unit_id',
        'barcode', 'tiktok_product_id', 'tiktok_sku_id', 'sku', 'name', 'description', 'image',
        'base_price', 'sell_price', 'min_sell_price', 'wholesale_price', 'wholesale_min_qty',
        'tax_rate', 'tax_type', 'is_active', 'is_bundle', 'is_service', 'track_stock',
        'allow_negative_stock', 'min_stock_alert', 'expiry_date',
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'is_bundle' => 'boolean',
        'is_service' => 'boolean',
        'track_stock' => 'boolean',
        'allow_negative_stock' => 'boolean',
        'base_price' => 'decimal:2',
        'sell_price' => 'decimal:2',
        'min_sell_price' => 'decimal:2',
        'wholesale_price' => 'decimal:2',
        'tax_rate' => 'decimal:2',
        'expiry_date' => 'date:Y-m-d',
    ];

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }

    public function category()
    {
        return $this->belongsTo(Category::class);
    }

    public function supplier()
    {
        return $this->belongsTo(Supplier::class);
    }

    public function unit()
    {
        return $this->belongsTo(Unit::class);
    }

    public function variants()
    {
        return $this->hasMany(ProductVariant::class);
    }

    public function prices()
    {
        return $this->hasMany(ProductPrice::class);
    }

    public function stocks()
    {
        return $this->hasMany(Stock::class);
    }

    public function stockMutations()
    {
        return $this->hasMany(StockMutation::class);
    }

    public function bundleComponents()
    {
        return $this->hasMany(ProductBundle::class, 'parent_product_id');
    }

    public function asComponentInBundles()
    {
        return $this->hasMany(ProductBundle::class, 'child_product_id');
    }

    /**
     * Total stok produk di branch (semua varian dijumlah).
     * Untuk produk tanpa varian, mengambil stok langsung.
     * Untuk bundle, menghitung stok secara dinamis berdasarkan komponennya.
     */
    public function getStockForBranch($branchId): float
    {
        if ($this->is_bundle) {
            return $this->getBundleStockForBranch($branchId);
        }
        return (float) $this->stocks()
            ->where('branch_id', $branchId)
            ->sum('quantity');
    }

    /**
     * Hitung stok bundle secara dinamis berdasarkan stok komponen-komponennya.
     */
    public function getBundleStockForBranch($branchId): float
    {
        $components = $this->bundleComponents()->with('childProduct')->get();
        if ($components->isEmpty()) {
            return 0;
        }

        $minStock = null;
        foreach ($components as $component) {
            $childProduct = $component->childProduct;
            if (!$childProduct) continue;

            $childVariantId = $component->child_variant_id;
            
            $stockQuery = $childProduct->stocks()->where('branch_id', $branchId);
            if ($childVariantId) {
                $stockQuery->where('variant_id', $childVariantId);
            } else {
                $stockQuery->whereNull('variant_id');
            }
            
            $stockQty = (float) ($stockQuery->value('quantity') ?? 0);
            
            $possibleBundles = floor($stockQty / (float) $component->quantity);
            if ($minStock === null || $possibleBundles < $minStock) {
                $minStock = $possibleBundles;
            }
        }

        return $minStock !== null ? max(0, $minStock) : 0;
    }

    /**
     * Stok per varian untuk branch tertentu.
     * Return: [['variant_id' => X, 'label' => '...', 'stock' => N, 'price' => ...], ...]
     */
    public function getVariantStocksForBranch($branchId): array
    {
        return $this->variants->map(function ($variant) use ($branchId) {
            $stock = $this->stocks()
                ->where('branch_id', $branchId)
                ->where('variant_id', $variant->id)
                ->first();
            return [
                'variant_id' => $variant->id,
                'label'      => trim($variant->name . ' ' . $variant->value),
                'stock'      => $stock ? (float) $stock->quantity : 0,
                'price'      => $variant->price ?? $this->sell_price,
            ];
        })->toArray();
    }

    public function getSellPriceWithTax(): float
    {
        if ($this->tax_type === 'exclusive') {
            return $this->sell_price * (1 + $this->tax_rate / 100);
        }
        return $this->sell_price;
    }

    public function getMarginAttribute(): float
    {
        if ($this->base_price == 0) return 0;
        return round((($this->sell_price - $this->base_price) / $this->base_price) * 100, 2);
    }

    public function scopeActive($query)
    {
        return $query->where('is_active', true);
    }

    public function scopeSearch($query, string $keyword)
    {
        return $query->where(function ($q) use ($keyword) {
            $q->where('name', 'like', "%{$keyword}%")
              ->orWhere('barcode', $keyword)
              ->orWhere('sku', 'like', "%{$keyword}%");
        });
    }

    protected static function booted()
    {
        static::saved(function ($product) {
            \App\Services\InMarketplaceSyncService::syncProduct($product);
        });

        static::deleted(function ($product) {
            \App\Services\InMarketplaceSyncService::deleteProduct($product);
        });
    }
}
