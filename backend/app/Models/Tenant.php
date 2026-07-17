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
        'qris_status', 'qris_balance',
        'withdraw_bank_name', 'withdraw_bank_account_number', 'withdraw_bank_account_name',
        'xendit_sub_account_id', 'xendit_sub_account_status',
    ];

    protected $casts = [
        'settings' => 'array',
        'ppob_balance' => 'float',
        'qris_balance' => 'float',
    ];

    public function ppobMutations()
    {
        return $this->hasMany(TenantPpobMutation::class);
    }

    public function branches()
    {
        return $this->hasMany(Branch::class);
    }

    public function users()
    {
        return $this->hasMany(User::class);
    }

    public function subscriptions()
    {
        return $this->hasMany(TenantSubscription::class);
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

    public function employees()
    {
        return $this->hasMany(Employee::class);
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
        if ($moduleKey === 'inmarketplace') {
            return false;
        }
        if ($moduleKey === 'inabsen') {
            // Modul absensi memerlukan fitur karyawan aktif pada subscription plan-nya
            $sub = $this->activeSubscription()->first();
            $hasEmployee = $sub && $sub->plan && $sub->plan->has_employee;
            if (!$hasEmployee) {
                return false;
            }
        }
        $module = $this->modules()->where('module_key', $moduleKey)->first();
        return $module ? $module->isActive() : false;
    }

    public function getMainBranchAttribute()
    {
        return $this->branches()->where('is_main', true)->first();
    }

    public function isActive(): bool
    {
        return $this->status === 'active';
    }
}
