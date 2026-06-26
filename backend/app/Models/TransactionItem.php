<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class TransactionItem extends Model
{
    use HasFactory;

    protected $fillable = [
        'transaction_id', 'product_id', 'product_name', 'barcode', 'sku',
        'quantity', 'unit_price', 'base_price', 'discount_amount',
        'subtotal', 'tax_rate', 'tax_amount', 'total', 'is_ppob', 'ppob_data',
    ];

    protected $casts = [
        'quantity' => 'decimal:3',
        'unit_price' => 'decimal:2',
        'base_price' => 'decimal:2',
        'discount_amount' => 'decimal:2',
        'subtotal' => 'decimal:2',
        'tax_rate' => 'decimal:2',
        'tax_amount' => 'decimal:2',
        'total' => 'decimal:2',
        'is_ppob' => 'boolean',
        'ppob_data' => 'array',
    ];

    public function transaction() { return $this->belongsTo(Transaction::class); }
    public function product() { return $this->belongsTo(Product::class); }

    public function getProfitAttribute(): float
    {
        return ($this->unit_price - $this->base_price) * $this->quantity - $this->discount_amount;
    }
}
