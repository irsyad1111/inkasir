<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CashRegister extends Model
{
    protected $fillable = [
        'branch_id', 'user_id', 'opening_cash', 'closing_cash', 'actual_cash',
        'difference', 'total_sales', 'total_cash_in', 'total_cash_out',
        'total_transactions', 'status', 'opened_at', 'closed_at', 'closing_notes',
    ];
    protected $casts = [
        'opening_cash' => 'decimal:2', 'closing_cash' => 'decimal:2',
        'actual_cash' => 'decimal:2', 'difference' => 'decimal:2',
        'total_sales' => 'decimal:2', 'total_cash_in' => 'decimal:2',
        'total_cash_out' => 'decimal:2', 'opened_at' => 'datetime', 'closed_at' => 'datetime',
    ];
    public function branch() { return $this->belongsTo(Branch::class); }
    public function user() { return $this->belongsTo(User::class); }
}
