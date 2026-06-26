<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Stock extends Model
{
    protected $fillable = ['product_id', 'variant_id', 'branch_id', 'quantity', 'min_stock'];
    protected $casts = ['quantity' => 'decimal:3', 'min_stock' => 'decimal:3'];

    public function product() { return $this->belongsTo(Product::class); }
    public function branch() { return $this->belongsTo(Branch::class); }
    public function variant() { return $this->belongsTo(ProductVariant::class, 'variant_id'); }

    public function isLowStock(): bool
    {
        return $this->quantity <= $this->min_stock;
    }
}
