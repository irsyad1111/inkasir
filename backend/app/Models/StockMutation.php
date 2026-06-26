<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class StockMutation extends Model
{
    protected $fillable = [
        'product_id', 'branch_id', 'user_id', 'stock_batch_id', 'type',
        'quantity', 'quantity_before', 'quantity_after',
        'base_price', 'reference_id', 'reference_type', 'notes',
    ];

    protected $casts = [
        'quantity' => 'decimal:3',
        'quantity_before' => 'decimal:3',
        'quantity_after' => 'decimal:3',
        'base_price' => 'decimal:2',
    ];

    public function product() { return $this->belongsTo(Product::class); }
    public function branch() { return $this->belongsTo(Branch::class); }
    public function user() { return $this->belongsTo(User::class); }
    public function stockBatch() { return $this->belongsTo(StockBatch::class); }
    public function reference() { return $this->morphTo(); }
}
