<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class SubscriptionPlan extends Model
{
    use HasFactory;

    protected $fillable = [
        'name', 'slug', 'description', 'price_monthly', 'price_yearly',
        'max_branches', 'max_products', 'has_tiktok_shop', 'has_payment_gateway',
        'has_shipping_rates', 'has_wa_notification', 'has_custom_domain',
        'features', 'is_active', 'sort_order', 'has_trial', 'trial_days',
    ];

    protected $casts = [
        'features'            => 'array',
        'is_active'           => 'boolean',
        'has_tiktok_shop'     => 'boolean',
        'has_payment_gateway' => 'boolean',
        'has_shipping_rates'  => 'boolean',
        'has_wa_notification' => 'boolean',
        'has_custom_domain'   => 'boolean',
        'has_trial'           => 'boolean',
        'trial_days'          => 'integer',
        'price_monthly'       => 'decimal:2',
        'price_yearly'        => 'decimal:2',
        'sort_order'          => 'integer',
        'max_branches'        => 'integer',
        'max_products'        => 'integer',
    ];

    public function tenantModules()
    {
        return $this->hasMany(TenantModule::class, 'plan_id');
    }

    public function getDiscountPercentAttribute(): float
    {
        if ($this->price_monthly == 0) return 0;
        $monthlyTotal = $this->price_monthly * 12;
        return round((($monthlyTotal - $this->price_yearly) / $monthlyTotal) * 100, 1);
    }
}
