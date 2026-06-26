<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Tenant extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'name', 'slug', 'logo', 'email', 'phone', 'address',
        'city', 'province', 'postal_code', 'npwp', 'status', 'settings',
        'referred_by_sales_id', 'referral_code', 'ppob_balance', 'latitude', 'longitude',
    ];

    protected $casts = [
        'settings' => 'array',
        'ppob_balance' => 'float',
    ];

    public function branches()
    {
        return $this->hasMany(Branch::class);
    }

    public function activeSubscription()
    {
        return $this->hasOne(TenantSubscription::class)->where('status', 'active')->latest();
    }

    public function products()
    {
        return $this->hasMany(Product::class);
    }

    public function members()
    {
        return $this->hasMany(Member::class);
    }

    public function transactions()
    {
        return $this->hasMany(Transaction::class);
    }

    public function modules()
    {
        return $this->hasMany(TenantModule::class);
    }

    public function hasModule(string $moduleKey): bool
    {
        $module = $this->modules()->where('module_key', $moduleKey)->first();
        return $module ? $module->isActive() : false;
    }

    public function getMainBranchAttribute()
    {
        return $this->branches()->where('is_main', true)->first() ?: $this->branches()->first();
    }

    public function isActive(): bool
    {
        return $this->status === 'active';
    }
}
