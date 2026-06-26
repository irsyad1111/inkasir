<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PpobProduct extends Model
{
    protected $fillable = [
        'category_id', 'product_code', 'name', 'brand', 'type',
        'seller_name', 'base_price', 'admin_fee', 'is_active', 'synced_at', 'raw_data',
    ];
    protected $casts = [
        'is_active' => 'boolean',
        'base_price' => 'decimal:2',
        'admin_fee' => 'decimal:2',
        'synced_at' => 'datetime',
        'raw_data' => 'array',
    ];

    public function category() { return $this->belongsTo(PpobCategory::class, 'category_id'); }
    public function priceSettings() { return $this->hasMany(PpobPriceSetting::class); }
    public function transactions() { return $this->hasMany(PpobTransaction::class); }

    public function getPriceForTenant(?int $tenantId): float
    {
        // Cek harga khusus tenant, fallback ke global
        $setting = $this->priceSettings()
            ->where(function($q) use ($tenantId) {
                $q->where('tenant_id', $tenantId)
                  ->orWhereNull('tenant_id');
            })
            ->orderByRaw("tenant_id IS NULL ASC")
            ->where('is_active', true)
            ->first();

        return $setting ? (float)$setting->sell_price : (float)$this->base_price + (float)$this->admin_fee;
    }
}
