<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class TenantModule extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'module_key',
        'status',
        'expires_at',
        'billing_cycle',
        'amount',
        'final_amount',
        'payment_status',
        'payment_ref',
        'payment_channel',
        'payment_data',
        'paid_at',
    ];

    protected $casts = [
        'expires_at' => 'datetime',
        'paid_at' => 'datetime',
        'payment_data' => 'array',
        'amount' => 'decimal:2',
        'final_amount' => 'decimal:2',
    ];

    protected static function booted()
    {
        static::saved(function ($tenantModule) {
            try {
                $inmarketplaceUrl = \App\Models\SystemSetting::getVal('inmarketplace_backend_url') 
                    ?? env('INMARKETPLACE_API_URL') 
                    ?? 'http://127.0.0.1:8001';
                
                $tenant = $tenantModule->tenant;
                
                \Illuminate\Support\Facades\Http::timeout(3)->post(rtrim($inmarketplaceUrl, '/') . '/api/internal/sync-module', [
                    'tenant_id'      => $tenantModule->tenant_id,
                    'module_key'     => $tenantModule->module_key,
                    'status'         => $tenantModule->status,
                    'expires_at'     => $tenantModule->expires_at ? $tenantModule->expires_at->toDateTimeString() : null,
                    'billing_cycle'  => $tenantModule->billing_cycle,
                    'amount'         => $tenantModule->amount,
                    'final_amount'   => $tenantModule->final_amount,
                    'payment_status' => $tenantModule->payment_status,
                    'payment_ref'    => $tenantModule->payment_ref,
                    'payment_channel'=> $tenantModule->payment_channel,
                    'payment_data'   => $tenantModule->payment_data,
                    'paid_at'        => $tenantModule->paid_at ? $tenantModule->paid_at->toDateTimeString() : null,
                    'tenant'         => $tenant ? [
                        'name' => $tenant->name,
                        'slug' => $tenant->slug,
                        'logo' => $tenant->logo,
                        'email' => $tenant->email,
                        'phone' => $tenant->phone,
                        'address' => $tenant->address,
                        'city' => $tenant->city,
                        'province' => $tenant->province,
                        'postal_code' => $tenant->postal_code,
                        'npwp' => $tenant->npwp,
                        'status' => $tenant->status,
                        'settings' => $tenant->settings,
                    ] : null,
                ]);
            } catch (\Exception $e) {
                \Illuminate\Support\Facades\Log::error("Failed to sync module change to InMarketplace: " . $e->getMessage());
            }
        });
    }

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }

    public function isActive(): bool
    {
        if ($this->status !== 'active') {
            return false;
        }

        if ($this->expires_at && $this->expires_at->isPast()) {
            return false;
        }

        return true;
    }
}
