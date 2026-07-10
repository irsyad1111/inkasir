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
                // Self-healing: jika tidak ada langganan aktif sama sekali, berikan starter plan gratis selamanya
                $starterPlan = \App\Models\SubscriptionPlan::where('slug', 'starter')->first();
                if ($starterPlan) {
                    $activeSub = \App\Models\TenantSubscription::create([
                        'tenant_id' => $tenant->id,
                        'plan_id' => $starterPlan->id,
                        'status' => 'active',
                        'billing_cycle' => 'monthly',
                        'amount' => 0,
                        'discount_amount' => 0,
                        'final_amount' => 0,
                        'start_date' => now(),
                        'end_date' => now()->addYears(100),
                        'payment_status' => 'paid',
                    ]);
                    $tenant->status = 'active';
                    $tenant->save();
                } else {
                    return response()->json([
                        'message' => 'Anda belum memiliki langganan aktif.',
                        'code'    => 'TENANT_INACTIVE',
                        'status'  => 'expired',
                    ], 403);
                }
            }

            $endDate = \Carbon\Carbon::parse($activeSub->end_date)->endOfDay();
            $today = now();
            $daysRemaining = max(0, $today->diffInDays($endDate, false));

            if ($daysRemaining <= 0) {
                // Langganan habis. Cek apakah ini trial paket non-starter (Lite / Premium)
                $currentPlan = $activeSub->plan;
                $isTrial = $currentPlan && $currentPlan->slug !== 'starter' && $tenant->status === 'trial';

                if ($isTrial) {
                    // Update subscription sebelumnya menjadi expired
                    $activeSub->status = 'expired';
                    $activeSub->save();

                    // Buat subscription baru untuk starter plan (Free) gratis selamanya
                    $starterPlan = \App\Models\SubscriptionPlan::where('slug', 'starter')->first();
                    if ($starterPlan) {
                        $newSub = \App\Models\TenantSubscription::create([
                            'tenant_id' => $tenant->id,
                            'plan_id' => $starterPlan->id,
                            'status' => 'active',
                            'billing_cycle' => 'monthly',
                            'amount' => 0,
                            'discount_amount' => 0,
                            'final_amount' => 0,
                            'start_date' => now(),
                            'end_date' => now()->addYears(100),
                            'payment_status' => 'paid',
                        ]);

                        // Ubah status tenant menjadi active
                        $tenant->status = 'active';
                        $tenant->save();

                        // Lanjutkan request dengan subscription baru
                        $activeSub = $newSub;
                        $endDate = \Carbon\Carbon::parse($activeSub->end_date)->endOfDay();
                        $daysRemaining = max(0, $today->diffInDays($endDate, false));
                    } else {
                        return response()->json([
                            'message' => 'Langganan toko Anda sudah berakhir atau kedaluwarsa.',
                            'code'    => 'TENANT_INACTIVE',
                            'status'  => 'expired',
                        ], 403);
                    }
                } else {
                    // Jika memang paket berbayar biasa / starter yang habis, kunci akses ke expired
                    if ($tenant->status !== 'expired') {
                        $tenant->status = 'expired';
                        $tenant->save();
                    }
                    return response()->json([
                        'message' => 'Langganan toko Anda sudah berakhir atau kedaluwarsa.',
                        'code'    => 'TENANT_INACTIVE',
                        'status'  => 'expired',
                    ], 403);
                }
            }
        }

        return $next($request);
    }
}
