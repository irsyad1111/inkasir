<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Tenant;
use App\Models\TenantQrisWithdrawal;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class TenantQrisWithdrawalController extends Controller
{
    private function resolveTenantId(Request $request): ?int
    {
        $user = $request->user();
        $tenantId = $user->tenant_id;
        if (!$tenantId) {
            $employee = \App\Models\Employee::where('user_id', $user->id)->first();
            $tenantId = $employee?->tenant_id;
        }
        return $tenantId ? (int) $tenantId : null;
    }

    public function index(Request $request)
    {
        $tenantId = $this->resolveTenantId($request);
        if (!$tenantId) {
            return response()->json(['message' => 'Tenant tidak ditemukan.'], 404);
        }

        $withdrawals = TenantQrisWithdrawal::where('tenant_id', $tenantId)
            ->orderBy('id', 'desc')
            ->get();

        return response()->json($withdrawals);
    }

    public function store(Request $request)
    {
        $tenantId = $this->resolveTenantId($request);
        if (!$tenantId) {
            return response()->json(['message' => 'Tenant tidak ditemukan.'], 404);
        }

        $tenant = Tenant::findOrFail($tenantId);

        if ($tenant->qris_status !== 'approved') {
            return response()->json(['message' => 'Layanan QRIS Anda belum aktif atau disetujui.'], 403);
        }

        $request->validate([
            'amount' => 'required|numeric|min:10000',
            'bank_name' => 'required|string|max:100',
            'bank_account_number' => 'required|string|max:50',
            'bank_account_name' => 'required|string|max:100',
        ]);

        $amount = (float) $request->amount;

        if ($tenant->qris_balance < $amount) {
            return response()->json(['message' => 'Saldo QRIS tidak mencukupi untuk penarikan ini.'], 400);
        }

        // Cek apakah ada penarikan yang masih pending
        $hasPending = TenantQrisWithdrawal::where('tenant_id', $tenantId)
            ->where('status', 'pending')
            ->exists();

        if ($hasPending) {
            return response()->json(['message' => 'Anda masih memiliki permohonan penarikan yang sedang diproses.'], 400);
        }

        $withdrawal = DB::transaction(function () use ($tenant, $amount, $request) {
            // Debit saldo
            $tenant->decrement('qris_balance', $amount);

            // Buat request
            return TenantQrisWithdrawal::create([
                'tenant_id' => $tenant->id,
                'amount' => $amount,
                'bank_name' => $request->bank_name,
                'bank_account_number' => $request->bank_account_number,
                'bank_account_name' => $request->bank_account_name,
                'status' => 'pending',
            ]);
        });

        return response()->json([
            'message' => 'Permohonan penarikan dana QRIS berhasil dikirim.',
            'withdrawal' => $withdrawal,
            'qris_balance' => (float)$tenant->fresh()->qris_balance
        ]);
    }
}
