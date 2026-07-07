<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class TenantQrisWithdrawal extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'amount',
        'admin_fee',
        'net_amount',
        'bank_name',
        'bank_account_number',
        'bank_account_name',
        'status',
        'rejection_reason',
        'paid_at',
        'payment_receipt',
    ];

    protected $casts = [
        'amount' => 'float',
        'admin_fee' => 'float',
        'net_amount' => 'float',
        'paid_at' => 'datetime',
    ];

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }
}
