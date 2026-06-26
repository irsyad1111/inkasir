<?php

namespace App\Http\Controllers\Api\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\SalesProfile;
use App\Models\SalesCommission;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class SalesManagementController extends Controller
{
    /**
     * Get list of all sales agents.
     */
    public function index()
    {
        $sales = User::role('sales')
            ->with('salesProfile')
            ->latest()
            ->get()
            ->map(function ($user) {
                $pendingEarned = (float) \App\Models\SalesCommission::where('sales_id', $user->id)->where('status', 'pending')->sum('amount');
                $paidEarned    = (float) \App\Models\SalesCommission::where('sales_id', $user->id)->where('status', 'paid')->sum('amount');
                
                $user->pending_balance = $pendingEarned;
                $user->paid_balance    = $paidEarned;
                return $user;
            });

        return response()->json($sales);
    }

    /**
     * Store a new sales agent.
     */
    public function store(Request $request)
    {
        $request->validate([
            'name'             => 'required|string|max:255',
            'email'            => 'required|email|unique:users,email',
            'phone'            => 'nullable|string|max:20',
            'password'         => 'required|string|min:8',
            'referral_code'    => 'required|string|max:50|unique:sales_profiles,referral_code',
            'commission_type'  => 'required|string|in:percentage,fixed,flat',
            'commission_value' => 'required|numeric|min:0',
        ]);

        try {
            DB::beginTransaction();

            // 1. Create user
            $user = User::create([
                'name'      => $request->name,
                'email'     => $request->email,
                'phone'     => $request->phone,
                'password'  => Hash::make($request->password),
                'status'    => 'active',
                'tenant_id' => null,
                'branch_id' => null,
            ]);

            // 2. Assign Spatie role
            $user->assignRole('sales');

            // 3. Create Sales profile
            $user->salesProfile()->create([
                'referral_code'    => strtoupper($request->referral_code),
                'commission_type'  => $request->commission_type,
                'commission_value' => $request->commission_value,
                'is_active'        => true,
            ]);

            DB::commit();

            return response()->json([
                'message' => 'Sales berhasil didaftarkan.',
                'sales'   => $user->load('salesProfile'),
            ], 201);

        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json([
                'message' => 'Gagal mendaftarkan sales: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Update sales agent.
     */
    public function update(Request $request, $id)
    {
        $user = User::findOrFail($id);
        $profile = $user->salesProfile()->firstOrCreate([], [
            'referral_code' => 'SLS-' . Str::random(5),
            'commission_type' => 'percentage',
            'commission_value' => 10,
        ]);

        $request->validate([
            'name'             => 'required|string|max:255',
            'email'            => 'required|email|unique:users,email,' . $user->id,
            'phone'            => 'nullable|string|max:20',
            'password'         => 'nullable|string|min:8',
            'referral_code'    => 'required|string|max:50|unique:sales_profiles,referral_code,' . $profile->id,
            'commission_type'  => 'required|string|in:percentage,fixed,flat',
            'commission_value' => 'required|numeric|min:0',
            'is_active'        => 'required|boolean',
        ]);

        try {
            DB::beginTransaction();

            $userFields = [
                'name'  => $request->name,
                'email' => $request->email,
                'phone' => $request->phone,
            ];

            if ($request->filled('password')) {
                $userFields['password'] = Hash::make($request->password);
            }

            $user->update($userFields);

            $profile->update([
                'referral_code'    => strtoupper($request->referral_code),
                'commission_type'  => $request->commission_type,
                'commission_value' => $request->commission_value,
                'is_active'        => $request->is_active,
            ]);

            DB::commit();

            return response()->json([
                'message' => 'Data sales berhasil diperbarui.',
                'sales'   => $user->load('salesProfile'),
            ]);

        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json([
                'message' => 'Gagal memperbarui data sales: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Delete sales agent.
     */
    public function destroy($id)
    {
        $user = User::findOrFail($id);
        if ($user->hasRole('super_admin')) {
            return response()->json(['message' => 'Tidak bisa menghapus super admin.'], 403);
        }

        $user->delete();
        return response()->json(['message' => 'Akun sales berhasil dihapus.']);
    }

    /**
     * Get list of all commissions.
     */
    public function commissions()
    {
        $commissions = SalesCommission::with(['sales', 'tenant', 'subscription.plan'])
            ->latest()
            ->get();

        return response()->json($commissions);
    }

    /**
     * Settle / Pay commission.
     */
    public function payCommission(Request $request, $id)
    {
        $commission = SalesCommission::findOrFail($id);
        
        $request->validate([
            'payment_receipt' => 'nullable|string|max:255',
        ]);

        $commission->update([
            'status'          => 'paid',
            'paid_at'         => now(),
            'payment_receipt' => $request->payment_receipt ?? 'Ditransfer manual oleh Admin',
        ]);

        return response()->json([
            'message'    => 'Komisi berhasil dibayarkan.',
            'commission' => $commission->load(['sales', 'tenant', 'subscription.plan']),
        ]);
    }

    /**
     * Get list of all withdrawal requests.
     */
    public function withdrawals()
    {
        $withdrawals = \App\Models\SalesWithdrawal::with('sales.salesProfile')
            ->latest()
            ->get();

        return response()->json($withdrawals);
    }

    /**
     * Approve and pay a withdrawal request.
     */
    public function payWithdrawal(Request $request, $id)
    {
        $withdrawal = \App\Models\SalesWithdrawal::findOrFail($id);
        
        $request->validate([
            'payment_receipt' => 'nullable|string|max:255',
        ]);

        if ($withdrawal->status !== 'pending') {
            return response()->json(['message' => 'Pengajuan penarikan ini sudah diproses.'], 422);
        }

        try {
            DB::beginTransaction();

            // 1. Update withdrawal status
            $withdrawal->update([
                'status'          => 'completed',
                'paid_at'         => now(),
                'payment_receipt' => $request->payment_receipt ?? 'Transfer Payout Request #' . $withdrawal->id,
            ]);

            // 2. Mark all pending commissions for this sales agent as paid
            SalesCommission::where('sales_id', $withdrawal->sales_id)
                ->where('status', 'pending')
                ->update([
                    'status'          => 'paid',
                    'paid_at'         => now(),
                    'payment_receipt' => 'Withdrawal #' . $withdrawal->id . ' - ' . ($request->payment_receipt ?? 'Paid'),
                ]);

            DB::commit();

            return response()->json([
                'message'    => 'Penarikan komisi berhasil dicairkan!',
                'withdrawal' => $withdrawal->load('sales'),
            ]);

        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json([
                'message' => 'Gagal mencairkan komisi: ' . $e->getMessage()
            ], 500);
        }
    }
}
