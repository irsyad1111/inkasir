<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureTenantIsActive
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        // Bypass check for license endpoints so that expired tenants can still renew/upgrade
        if ($request->is('api/admin/license*') || $request->is('admin/license*')) {
            return $next($request);
        }

        if ($user && $user->tenant_id && !$user->hasRole('super_admin')) {
            $tenant = $user->tenant;

            if (!$tenant) {
                return response()->json(['message' => 'Tenant tidak ditemukan.'], 403);
            }

            if (!in_array($tenant->status, ['active', 'trial'])) {
                return response()->json([
                    'message' => 'Langganan toko Anda sudah berakhir atau disuspend.',
                    'code'    => 'TENANT_INACTIVE',
                    'status'  => $tenant->status,
                ], 403);
            }

            // Check active subscription expiry
            $activeSub = \App\Models\TenantSubscription::where('tenant_id', $tenant->id)
                ->where('status', 'active')
                ->orderByDesc('created_at')
                ->first();

            if (!$activeSub) {
                return response()->json([
                    'message' => 'Anda belum memiliki langganan aktif.',
                    'code'    => 'TENANT_INACTIVE',
                    'status'  => 'expired',
                ], 403);
            }

            $endDate = \Carbon\Carbon::parse($activeSub->end_date)->endOfDay();
            $today = now();
            $daysRemaining = max(0, $today->diffInDays($endDate, false));

            if ($daysRemaining <= 0) {
                return response()->json([
                    'message' => 'Langganan toko Anda sudah berakhir atau kedaluwarsa.',
                    'code'    => 'TENANT_INACTIVE',
                    'status'  => 'expired',
                ], 403);
            }
        }

        return $next($request);
    }
}
