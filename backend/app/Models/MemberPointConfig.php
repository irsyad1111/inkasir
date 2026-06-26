<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class MemberPointConfig extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id', 'is_enabled', 'earn_type', 'earn_value', 'earn_point',
        'earn_every_n_count', 'min_transaction', 'redeem_rate',
        'point_expiry_days', 'allow_redeem', 'max_redeem_percent',
    ];

    protected $casts = [
        'is_enabled' => 'boolean',
        'allow_redeem' => 'boolean',
        'earn_value' => 'decimal:2',
        'earn_point' => 'decimal:2',
        'min_transaction' => 'decimal:2',
        'redeem_rate' => 'decimal:2',
        'max_redeem_percent' => 'decimal:2',
    ];

    public function tenant() { return $this->belongsTo(Tenant::class); }

    public function calculatePoints(float $amount, int $transactionCount = 1): float
    {
        if (!$this->is_enabled) return 0;
        if ($amount < $this->min_transaction) return 0;

        return match($this->earn_type) {
            'per_amount' => floor($amount / $this->earn_value) * $this->earn_point,
            'per_transaction' => $this->earn_point,
            'per_count' => ($transactionCount % $this->earn_every_n_count === 0) ? $this->earn_point : 0,
            default => 0,
        };
    }

    public function pointsToRupiah(float $points): float
    {
        return $points * $this->redeem_rate;
    }
}
