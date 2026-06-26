<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Coupon extends Model
{
    protected $fillable = [
        'code', 'name', 'description', 'type', 'value', 'max_discount',
        'min_purchase', 'max_usage', 'used_count', 'valid_from', 'valid_until', 'is_active',
    ];
    protected $casts = [
        'value' => 'decimal:2', 'max_discount' => 'decimal:2',
        'min_purchase' => 'decimal:2', 'valid_from' => 'datetime',
        'valid_until' => 'datetime', 'is_active' => 'boolean',
    ];

    public function isValid(float $purchaseAmount = 0): bool
    {
        if (!$this->is_active) return false;
        if (now()->lt($this->valid_from) || now()->gt($this->valid_until)) return false;
        if ($this->max_usage && $this->used_count >= $this->max_usage) return false;
        if ($purchaseAmount < $this->min_purchase) return false;
        return true;
    }

    public function calculateDiscount(float $amount): float
    {
        $discount = $this->type === 'percent'
            ? $amount * ($this->value / 100)
            : $this->value;

        if ($this->max_discount) {
            $discount = min($discount, $this->max_discount);
        }
        return $discount;
    }
}
