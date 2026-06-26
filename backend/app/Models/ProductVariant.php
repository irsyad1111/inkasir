<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class ProductVariant extends Model
{
    use HasFactory;

    protected $fillable = [
        'product_id',
        'name',
        'value',
        'barcode',
        'tiktok_sku_id',
        'base_price',
        'sell_price',
        'additional_price',
        'track_stock',
        'initial_stock',
    ];

    protected $casts = [
        'base_price'       => 'decimal:2',
        'sell_price'       => 'decimal:2',
        'additional_price' => 'decimal:2',
        'initial_stock'    => 'decimal:3',
        'track_stock'      => 'boolean',
    ];

    public function getPriceAttribute()
    {
        $parentPrice = $this->product ? (float)$this->product->sell_price : 0;
        $additionalPrice = (float)($this->attributes['sell_price'] ?? $this->attributes['additional_price'] ?? 0);
        return $parentPrice + $additionalPrice;
    }

    public function getBasePriceAttribute()
    {
        $parentBasePrice = $this->product ? (float)$this->product->base_price : 0;
        $additionalBasePrice = (float)($this->attributes['base_price'] ?? 0);
        return $parentBasePrice + $additionalBasePrice;
    }

    public function product()
    {
        return $this->belongsTo(Product::class);
    }

    public function stocks()
    {
        return $this->hasMany(Stock::class, 'variant_id');
    }

    public function getStockForBranch(?int $branchId): float
    {
        if (!$this->track_stock || !$branchId) return 0;
        return (float)($this->stocks->where('branch_id', $branchId)->first()?->quantity ?? 0);
    }

    protected static function booted()
    {
        static::saved(function ($variant) {
            if ($variant->product) {
                \App\Services\InMarketplaceSyncService::syncProduct($variant->product);
            }
        });

        static::deleted(function ($variant) {
            if ($variant->product) {
                \App\Services\InMarketplaceSyncService::syncProduct($variant->product);
            }
        });
    }
}
