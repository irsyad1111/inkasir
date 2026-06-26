<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class PpobTopup extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'amount',
        'reference',
        'payment_method',
        'status',
        'payment_data',
        'approved_by',
        'approved_at',
    ];

    protected $casts = [
        'amount'       => 'float',
        'payment_data' => 'array',
        'approved_at'  => 'datetime',
    ];

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }

    public function approvedBy()
    {
        return $this->belongsTo(User::class, 'approved_by');
    }
}
