<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class StockOpnameItem extends Model
{
    use HasFactory;

    protected $fillable = [
        'stock_opname_id', 'product_id', 'variant_id', 'product_name', 'product_sku',
        'system_quantity', 'actual_quantity', 'difference', 'notes',
    ];

    protected $casts = [
        'system_quantity' => 'decimal:3',
        'actual_quantity' => 'decimal:3',
        'difference' => 'decimal:3',
    ];

    public function stockOpname() { return $this->belongsTo(StockOpname::class); }
    // withTrashed() agar nama produk tetap muncul meski produk sudah dihapus
    public function product() { return $this->belongsTo(Product::class)->withTrashed(); }
    public function variant()  { return $this->belongsTo(ProductVariant::class, 'variant_id'); }
}
