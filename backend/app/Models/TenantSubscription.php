<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class TenantSubscription extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id', 'plan_id', 'billing_cycle', 'amount', 'discount_amount',
        'final_amount', 'coupon_code', 'start_date', 'end_date',
        'status', 'payment_status', 'payment_ref', 'payment_channel',
        'payment_data', 'paid_at',
        'ai_scan_used', 'ai_scan_reset_at',
    ];

    protected $casts = [
        'payment_data' => 'array',
        'start_date'   => 'date',
        'end_date'     => 'date',
        'paid_at'      => 'datetime',
        'ai_scan_reset_at' => 'datetime',
        'ai_scan_used' => 'integer',
        'amount'       => 'decimal:2',
        'discount_amount' => 'decimal:2',
        'final_amount' => 'decimal:2',
    ];

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }

    public function plan()
    {
        return $this->belongsTo(SubscriptionPlan::class, 'plan_id');
    }

    public function reminders()
    {
        return $this->hasMany(LicenseReminder::class, 'subscription_id');
    }

    public function getDaysUntilExpireAttribute(): int
    {
        return now()->diffInDays($this->end_date, false);
    }

    public function isExpired(): bool
    {
        return $this->end_date->isPast();
    }

    public function isActive(): bool
    {
        return $this->status === 'active' && !$this->isExpired();
    }
}
