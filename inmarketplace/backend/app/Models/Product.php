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
        'tax_rate', 'tax_type', 'is_active', 'is_service', 'track_stock',
        'allow_negative_stock', 'min_stock_alert', 'product_source',
    ];

    public function isManagedByKasir(): bool
    {
        return $this->product_source === 'inkasir';
    }

    protected $casts = [
        'is_active' => 'boolean',
        'is_service' => 'boolean',
        'track_stock' => 'boolean',
        'allow_negative_stock' => 'boolean',
        'base_price' => 'decimal:2',
        'sell_price' => 'decimal:2',
        'min_sell_price' => 'decimal:2',
        'wholesale_price' => 'decimal:2',
        'tax_rate' => 'decimal:2',
    ];

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }

    public function category()
    {
        return $this->belongsTo(Category::class);
    }

    public function variants()
    {
        return $this->hasMany(ProductVariant::class);
    }

    public function stocks()
    {
        return $this->hasMany(Stock::class);
    }

    public function stockMutations()
    {
        return $this->hasMany(StockMutation::class);
    }

    public function getStockForBranch($branchId): float
    {
        return (float) $this->stocks()
            ->where('branch_id', $branchId)
            ->sum('quantity');
    }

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
}
