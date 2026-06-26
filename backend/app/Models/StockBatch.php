<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class StockBatch extends Model
{
    use HasFactory;

    protected $fillable = [
        'stock_id',
        'batch_number',
        'expired_at',
        'initial_quantity',
        'current_quantity',
        'unit_cost',
    ];

    protected $casts = [
        'expired_at' => 'date',
        'initial_quantity' => 'decimal:3',
        'current_quantity' => 'decimal:3',
        'unit_cost' => 'decimal:2',
    ];

    public function stock()
    {
        return $this->belongsTo(Stock::class);
    }
}
