<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class MemberPoint extends Model
{
    use HasFactory;

    protected $fillable = [
        'member_id', 'transaction_id', 'type', 'points',
        'balance_before', 'balance_after', 'expired_at', 'notes',
    ];

    protected $casts = [
        'points' => 'decimal:2',
        'balance_before' => 'decimal:2',
        'balance_after' => 'decimal:2',
        'expired_at' => 'datetime',
    ];

    public function member() { return $this->belongsTo(Member::class); }
    public function transaction() { return $this->belongsTo(Transaction::class); }
}
