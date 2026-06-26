<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class SalesCommission extends Model
{
    use HasFactory;

    protected $fillable = [
        'sales_id',
        'tenant_id',
        'subscription_id',
        'amount',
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

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }

    public function subscription()
    {
        return $this->belongsTo(TenantSubscription::class, 'subscription_id');
    }

    /**
     * Calculate and record sales commission for a subscription payment.
     */
    public static function calculateAndRecord($subscription): void
    {
        try {
            $tenant = $subscription->tenant;
            if (!$tenant) {
                return;
            }

            if (!$tenant->referred_by_sales_id) {
                return;
            }

            if (\App\Models\SystemSetting::getVal('sales_system_enabled', '1') !== '1') {
                return;
            }

            // Menghindari duplikasi komisi untuk subscription yang sama
            $exists = self::where('subscription_id', $subscription->id)->exists();
            if ($exists) {
                return;
            }

            $salesProfile = \App\Models\SalesProfile::where('user_id', $tenant->referred_by_sales_id)->first();
            $commissionType = $salesProfile ? $salesProfile->commission_type : \App\Models\SystemSetting::getVal('sales_default_commission_type', 'percentage');
            $commissionValue = $salesProfile ? $salesProfile->commission_value : (float) \App\Models\SystemSetting::getVal('sales_default_commission_value', 10);

            $amount = 0;
            $pricePaid = (float) $subscription->final_amount; // Nominal yang dibayar

            if ($commissionType === 'percentage') {
                $amount = ($commissionValue / 100) * $pricePaid;
            } elseif ($commissionType === 'fixed') {
                $amount = $pricePaid; // Nominal Paket (Harga paket sesuai pilihan)
            } else {
                $amount = $commissionValue; // Flat / Bonus Flat
            }

            if ($amount > 0) {
                self::create([
                    'sales_id'        => $tenant->referred_by_sales_id,
                    'tenant_id'       => $tenant->id,
                    'subscription_id' => $subscription->id,
                    'amount'          => $amount,
                    'status'          => 'pending',
                ]);
                \Log::info("Sales commission successfully recorded. Sales: {$tenant->referred_by_sales_id}, Amount: {$amount}");
            }
        } catch (\Exception $e) {
            \Log::error("Error in calculateAndRecord sales commission: " . $e->getMessage());
        }
    }
}
