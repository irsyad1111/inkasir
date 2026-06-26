<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class SalesWithdrawal extends Model
{
    use HasFactory;

    protected $fillable = [
        'sales_id',
        'amount',
        'bank_name',
        'bank_account_number',
        'bank_account_name',
        'status',
        'paid_at',
        'payment_receipt',
    ];

    protected $casts = [
        'amount' => 'float',
        'paid_at' => 'datetime',
    ];

    public function sales()
    {
        return $this->belongsTo(User::class, 'sales_id');
    }
}
