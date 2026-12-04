<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Transaction extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'tenant_id', 'branch_id', 'user_id', 'member_id',
        'transaction_code', 'type', 'local_id', 'device_id',
        'subtotal', 'discount_amount', 'discount_type', 'discount_ref',
        'tax_amount', 'service_charge', 'total', 'paid_amount', 'change_amount',
        'point_earned', 'point_redeemed', 'point_value',
        'status', 'sync_status', 'return_of_id', 'notes', 'receipt_number',
        // FnB & Delivery fields
        'order_type', 'table_number', 'queue_number',
        'delivery_order_number', 'delivery_customer_name', 'delivery_customer_phone',
        'delivery_customer_address', 'delivery_driver_name', 'delivery_driver_phone',
        'delivery_fee', 'delivery_commission_amount', 'delivery_net_amount', 'delivery_status',
    ];

    protected $casts = [
        'subtotal' => 'decimal:2',
        'discount_amount' => 'decimal:2',
        'tax_amount' => 'decimal:2',
        'service_charge' => 'decimal:2',
        'total' => 'decimal:2',
        'paid_amount' => 'decimal:2',
        'change_amount' => 'decimal:2',
        'point_earned' => 'decimal:2',
        'point_redeemed' => 'decimal:2',
        'point_value' => 'decimal:2',
    ];

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }

    public function branch()
    {
        return $this->belongsTo(Branch::class);
    }

    public function cashier()
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function member()
    {
        return $this->belongsTo(Member::class);
    }

    public function items()
    {
        return $this->hasMany(TransactionItem::class);
    }

    public function payments()
    {
        return $this->hasMany(TransactionPayment::class);
    }

    public function returnOf()
    {
        return $this->belongsTo(Transaction::class, 'return_of_id');
    }

    public function returns()
    {
        return $this->hasMany(Transaction::class, 'return_of_id');
    }

    public function pointHistory()
    {
        return $this->hasMany(MemberPoint::class);
    }

    public static function generateCode(int $branchId): string
    {
        $prefix = 'TRX';
        $date = now()->format('Ymd');
        $branchStr = str_pad($branchId, 3, '0', STR_PAD_LEFT);
        
        $baseCount = static::withTrashed()
            ->whereDate('created_at', today())
            ->where('branch_id', $branchId)
            ->count() + 1;
            
        $attempts = 0;
        do {
            $count = $baseCount + $attempts;
            $code = $prefix . $branchStr . $date . str_pad($count, 5, '0', STR_PAD_LEFT);
            $exists = static::withTrashed()->where('transaction_code', $code)->exists();
            $attempts++;
        } while ($exists && $attempts < 100);

        if ($exists) {
            $code = $prefix . $branchStr . $date . str_pad($baseCount + $attempts, 5, '0', STR_PAD_LEFT) . strtoupper(\Illuminate\Support\Str::random(4));
        }

        return $code;
    }

    public function getNetProfitAttribute(): float
    {
        $cogs = $this->items->sum(fn($i) => $i->base_price * $i->quantity);
        return $this->total - $cogs - $this->discount_amount;
    }
}
