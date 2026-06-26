<?php

namespace App\Http\Controllers\Api\Sales;

use App\Http\Controllers\Controller;
use App\Models\Tenant;
use App\Models\SalesCommission;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class SalesDashboardController extends Controller
{
    /**
     * Get Sales dashboard overview metrics and logs.
     */
    public function index()
    {
        $user = Auth::user();
        if (!$user) {
            return response()->json(['message' => 'Unauthorized'], 401);
        }

        // 1. Get referral profile
        $profile = $user->salesProfile;
        if (!$profile) {
            $profile = \App\Models\SalesProfile::create([
                'user_id'          => $user->id,
                'referral_code'    => 'SLS-' . strtoupper(\Illuminate\Support\Str::random(5)),
                'commission_type'  => \App\Models\SystemSetting::getVal('sales_default_commission_type', 'percentage'),
                'commission_value' => (float) \App\Models\SystemSetting::getVal('sales_default_commission_value', 10),
                'is_active'        => true,
            ]);
        }

        // 2. Metrics
        $totalCustomers = Tenant::where('referred_by_sales_id', $user->id)->count();
        $totalEarned    = SalesCommission::where('sales_id', $user->id)->sum('amount');
        $pendingEarned  = SalesCommission::where('sales_id', $user->id)->where('status', 'pending')->sum('amount');
        $paidEarned     = SalesCommission::where('sales_id', $user->id)->where('status', 'paid')->sum('amount');

        // 3. Customers Referred Log
        $customers = Tenant::where('referred_by_sales_id', $user->id)
            ->with(['activeSubscription.plan', 'subscriptions.plan'])
            ->latest()
            ->get()
            ->map(function ($t) {
                return [
                    'id'            => $t->id,
                    'name'          => $t->name,
                    'phone'         => $t->phone,
                    'status'        => $t->status, // trial, active, expired, suspended
                    'created_at'    => $t->created_at,
                    'active_plan'   => $t->activeSubscription->plan->name ?? ($t->subscriptions()->latest()->first()->plan->name ?? 'None'),
                    'billing_cycle' => $t->activeSubscription->billing_cycle ?? ($t->subscriptions()->latest()->first()->billing_cycle ?? 'N/A'),
                ];
            });

        // 4. Commissions Log
        $commissions = SalesCommission::where('sales_id', $user->id)
            ->with(['tenant', 'subscription.plan'])
            ->latest()
            ->get();

        // 5. Withdrawals Log
        $withdrawals = \App\Models\SalesWithdrawal::where('sales_id', $user->id)
            ->latest()
            ->get();

        return response()->json([
            'profile' => [
                'name'             => $user->name,
                'email'            => $user->email,
                'phone'            => $user->phone,
                'referral_code'    => $profile->referral_code ?? 'SLS-NONE',
                'commission_type'  => $profile->commission_type ?? 'percentage',
                'commission_value' => $profile->commission_value ?? 0,
                'bank_name'           => $profile->bank_name ?? '',
                'bank_account_number' => $profile->bank_account_number ?? '',
                'bank_account_name'   => $profile->bank_account_name ?? '',
                'is_active'        => $profile->is_active ?? false,
            ],
            'metrics' => [
                'total_customers' => $totalCustomers,
                'total_earned'    => (float) $totalEarned,
                'pending_earned'  => (float) $pendingEarned,
                'paid_earned'     => (float) $paidEarned,
            ],
            'customers'   => $customers,
            'commissions' => $commissions,
            'withdrawals' => $withdrawals,
        ]);
    }

    /**
     * Update Sales Bank details.
     */
    public function updateBank(Request $request)
    {
        $user = Auth::user();
        $request->validate([
            'bank_name'           => 'required|string|max:255',
            'bank_account_number' => 'required|string|max:255',
            'bank_account_name'   => 'required|string|max:255',
        ]);

        $profile = $user->salesProfile;
        if (!$profile) {
            return response()->json(['message' => 'Profil sales tidak ditemukan'], 404);
        }

        $profile->update([
            'bank_name'           => $request->bank_name,
            'bank_account_number' => $request->bank_account_number,
            'bank_account_name'   => $request->bank_account_name,
        ]);

        return response()->json([
            'message' => 'Data rekening bank berhasil diperbarui!',
            'profile' => [
                'bank_name'           => $profile->bank_name,
                'bank_account_number' => $profile->bank_account_number,
                'bank_account_name'   => $profile->bank_account_name,
            ]
        ]);
    }

    /**
     * Request commission withdrawal.
     */
    public function withdraw(Request $request)
    {
        $user = Auth::user();
        $profile = $user->salesProfile;
        
        if (!$profile || !$profile->bank_name || !$profile->bank_account_number || !$profile->bank_account_name) {
            return response()->json(['message' => 'Silakan isi data rekening bank Anda terlebih dahulu.'], 422);
        }

        // Hitung saldo pending
        $pendingEarned = (float) SalesCommission::where('sales_id', $user->id)->where('status', 'pending')->sum('amount');
        
        if ($pendingEarned <= 0) {
            return response()->json(['message' => 'Anda tidak memiliki saldo komisi pending untuk ditarik.'], 422);
        }

        // Cek jika ada request penarikan yang masih pending
        $hasPendingRequest = \App\Models\SalesWithdrawal::where('sales_id', $user->id)->where('status', 'pending')->exists();
        if ($hasPendingRequest) {
            return response()->json(['message' => 'Anda sudah memiliki pengajuan penarikan dana yang sedang diproses.'], 422);
        }

        // Buat pengajuan penarikan
        $withdrawal = \App\Models\SalesWithdrawal::create([
            'sales_id'            => $user->id,
            'amount'              => $pendingEarned,
            'bank_name'           => $profile->bank_name,
            'bank_account_number' => $profile->bank_account_number,
            'bank_account_name'   => $profile->bank_account_name,
            'status'              => 'pending',
        ]);

        return response()->json([
            'message' => 'Pengajuan penarikan komisi berhasil dikirim!',
            'withdrawal' => $withdrawal
        ]);
    }
}
