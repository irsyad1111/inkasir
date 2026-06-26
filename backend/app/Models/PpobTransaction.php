<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PpobTransaction extends Model
{
    protected $fillable = [
        'tenant_id', 'branch_id', 'user_id', 'transaction_id', 'ppob_product_id',
        'ref_id', 'customer_no', 'customer_name', 'base_price', 'sell_price',
        'profit', 'admin_fee', 'serial_number', 'status', 'message',
        'response_data', 'processed_at',
    ];
    protected $casts = [
        'base_price' => 'decimal:2', 'sell_price' => 'decimal:2',
        'profit' => 'decimal:2', 'admin_fee' => 'decimal:2',
        'response_data' => 'array', 'processed_at' => 'datetime',
    ];
    public function tenant() { return $this->belongsTo(Tenant::class); }
    public function branch() { return $this->belongsTo(Branch::class); }
    public function user() { return $this->belongsTo(User::class); }
    public function transaction() { return $this->belongsTo(Transaction::class); }
    public function ppobProduct() { return $this->belongsTo(PpobProduct::class); }
}
