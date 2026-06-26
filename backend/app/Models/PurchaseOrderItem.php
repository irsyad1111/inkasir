<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class PurchaseOrderItem extends Model
{
    use HasFactory;

    protected $fillable = [
        'purchase_order_id', 'product_id', 'variant_id', 'product_name', 'variant_label',
        'quantity', 'received_quantity', 'unit_price', 'discount', 'subtotal',
    ];

    protected $casts = [
        'quantity'          => 'integer',
        'received_quantity' => 'integer',
        'unit_price'        => 'decimal:2',
        'discount'          => 'decimal:2',
        'subtotal'          => 'decimal:2',
    ];

    public function purchaseOrder() { return $this->belongsTo(PurchaseOrder::class); }
    public function product() { return $this->belongsTo(Product::class); }
    public function variant() { return $this->belongsTo(\App\Models\ProductVariant::class, 'variant_id'); }
}
