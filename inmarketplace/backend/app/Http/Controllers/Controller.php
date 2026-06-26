<?php

namespace App\Http\Controllers;

use App\Models\Tenant;
use App\Models\TenantModule;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

abstract class Controller
{
    /**
     * Resolve tenant for ADMIN/DASHBOARD endpoints.
     * Requires both the tenant to be active AND the inmarketplace module subscription to be active.
     */
    protected function resolveTenantAndModule(Request $request)
    {
        $slug = $request->query('tenant');
        
        if (!$slug) {
            $host = $request->header('host', '');
            $parts = explode('.', $host);
            if (count($parts) > 2 && $parts[0] !== 'www' && $parts[0] !== 'inmarketplace') {
                $slug = $parts[0];
            }
        }

        if (!$slug) {
            throw new \Illuminate\Http\Exceptions\HttpResponseException(response()->json([
                'success' => false,
                'code'    => 'TENANT_NOT_FOUND',
                'message' => 'Toko tidak ditemukan. Harap sertakan parameter ?tenant=slug'
            ], 404));
        }

        // Fetch active tenant
        $tenant = Tenant::where('slug', $slug)->where('status', 'active')->first();
        if (!$tenant) {
            throw new \Illuminate\Http\Exceptions\HttpResponseException(response()->json([
                'success' => false,
                'code'    => 'TENANT_NOT_FOUND',
                'message' => 'Toko tidak ditemukan atau tidak aktif.'
            ], 404));
        }

        // Check if inmarketplace module is active (for admin/dashboard endpoints)
        $module = TenantModule::where('tenant_id', $tenant->id)
            ->where('module_key', 'inmarketplace')
            ->first();

        $isActive = false;
        if ($module) {
            $expiresAt = $module->expires_at;
            if ($module->status === 'active' && (!$expiresAt || Carbon::parse($expiresAt)->isFuture())) {
                $isActive = true;
            }
        }

        if (!$isActive) {
            throw new \Illuminate\Http\Exceptions\HttpResponseException(response()->json([
                'success' => false,
                'code'    => 'MODULE_INACTIVE',
                'message' => 'Modul InMarketplace belum diaktifkan atau masa aktifnya telah habis untuk toko ini.'
            ], 403));
        }

        return $tenant;
    }

    /**
     * Resolve tenant for PUBLIC STOREFRONT endpoints (buyers / visitors).
     * Only requires the tenant to exist and be active status.
     * Does NOT check subscription — storefront is publicly accessible.
     */
    protected function resolvePublicTenant(Request $request)
    {
        $slug = $request->query('tenant');

        if (!$slug) {
            $host = $request->header('host', '');
            $parts = explode('.', $host);
            if (count($parts) > 2 && $parts[0] !== 'www' && $parts[0] !== 'inmarketplace') {
                $slug = $parts[0];
            }
        }

        if (!$slug) {
            throw new \Illuminate\Http\Exceptions\HttpResponseException(response()->json([
                'success' => false,
                'code'    => 'TENANT_NOT_FOUND',
                'message' => 'Toko tidak ditemukan.'
            ], 404));
        }

        $tenant = Tenant::where('slug', $slug)->where('status', 'active')->first();
        if (!$tenant) {
            throw new \Illuminate\Http\Exceptions\HttpResponseException(response()->json([
                'success' => false,
                'code'    => 'TENANT_NOT_FOUND',
                'message' => 'Toko tidak ditemukan atau tidak aktif.'
            ], 404));
        }

        return $tenant;
    }
}
