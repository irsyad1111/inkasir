<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class SubscriptionPlan extends Model
{
    use HasFactory;

    protected $fillable = [
        'name', 'slug', 'description', 'price_monthly', 'price_yearly',
        'max_branches', 'max_users', 'max_products', 'max_transactions_monthly', 'max_report_history_days',
        'max_wa_daily_limit', 'has_wa_watermark', 'has_ppob',
        'has_member', 'has_employee', 'has_attendance', 'has_multi_branch',
        'has_custom_layout', 'has_wa_notification', 'has_fnb_features', 'has_ai_analyst', 'has_ai_product_scan', 'has_shared_qris',
        'max_ai_scan_monthly',
        'has_cash_reconciliation',
        'has_report_sales', 'has_report_po', 'has_report_loyalty', 'has_report_finance',
        'has_manual_transaction',
        'has_kasbon',
        'has_personal_finance',
        'has_product_bundling',
        'features', 'is_active', 'sort_order', 'has_trial', 'trial_days',
    ];

    protected $casts = [
        'features'          => 'array',
        'is_active'         => 'boolean',
        'max_transactions_monthly' => 'integer',
        'max_report_history_days' => 'integer',
        'max_wa_daily_limit' => 'integer',
        'has_wa_watermark'  => 'boolean',
        'has_ppob'          => 'boolean',
        'has_member'        => 'boolean',
        'has_employee'      => 'boolean',
        'has_attendance'    => 'boolean',
        'has_multi_branch'  => 'boolean',
        'has_custom_layout' => 'boolean',
        'has_wa_notification' => 'boolean',
        'has_fnb_features'  => 'boolean',
        'has_ai_analyst'    => 'boolean',
        'has_ai_product_scan' => 'boolean',
        'max_ai_scan_monthly' => 'integer',
        'has_shared_qris'   => 'boolean',
        'has_cash_reconciliation' => 'boolean',
        'has_report_sales'  => 'boolean',
        'has_report_po'     => 'boolean',
        'has_report_loyalty'=> 'boolean',
        'has_report_finance'=> 'boolean',
        'has_manual_transaction' => 'boolean',
        'has_kasbon'        => 'boolean',
        'has_personal_finance' => 'boolean',
        'has_product_bundling' => 'boolean',
        'has_trial'         => 'boolean',
        'trial_days'        => 'integer',
        'price_monthly'     => 'decimal:2',
        'price_yearly'      => 'decimal:2',
    ];

    public function subscriptions()
    {
        return $this->hasMany(TenantSubscription::class, 'plan_id');
    }

    public function getDiscountPercentAttribute(): float
    {
        if ($this->price_monthly == 0) return 0;
        $monthlyTotal = $this->price_monthly * 12;
        return round((($monthlyTotal - $this->price_yearly) / $monthlyTotal) * 100, 1);
    }
}
