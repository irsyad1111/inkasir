<?php

namespace App\Http\Controllers\Api\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\TenantQrisWithdrawal;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class SuperAdminQrisWithdrawalController extends Controller
{
    public function index(Request $request)
    {
        $status = $request->query('status');
        
        $query = TenantQrisWithdrawal::with('tenant')
            ->orderBy('id', 'desc');

        if ($status) {
            $query->where('status', $status);
        }

        $withdrawals = $query->paginate($request->query('per_page', 15));

        return response()->json($withdrawals);
    }

    public function approve(Request $request, $id)
    {
        $withdrawal = TenantQrisWithdrawal::findOrFail($id);

        if ($withdrawal->status !== 'pending') {
            return response()->json(['message' => 'Permohonan penarikan ini sudah diproses.'], 400);
        }

        $withdrawal->update([
            'status' => 'approved',
            'paid_at' => now(),
            'payment_receipt' => $request->payment_receipt ?? 'Transfer Manual #' . $withdrawal->id,
        ]);

        return response()->json([
            'message' => 'Permohonan penarikan QRIS berhasil disetujui.',
            'withdrawal' => $withdrawal
        ]);
    }

    public function reject(Request $request, $id)
    {
        $withdrawal = TenantQrisWithdrawal::findOrFail($id);

        if ($withdrawal->status !== 'pending') {
            return response()->json(['message' => 'Permohonan penarikan ini sudah diproses.'], 400);
        }

        $request->validate([
            'rejection_reason' => 'required|string|max:255',
        ]);

        DB::transaction(function () use ($withdrawal, $request) {
            // Kembalikan saldo ke tenant
            $tenant = $withdrawal->tenant;
            if ($tenant) {
                $tenant->increment('qris_balance', $withdrawal->amount);
            }

            // Update request
            $withdrawal->update([
                'status' => 'rejected',
                'rejection_reason' => $request->rejection_reason,
            ]);
        });

        return response()->json([
            'message' => 'Permohonan penarikan QRIS berhasil ditolak dan saldo dikembalikan.',
            'withdrawal' => $withdrawal
        ]);
    }

    public function adjustBalance(Request $request)
    {
        $request->validate([
            'tenant_id' => 'required|exists:tenants,id',
            'amount' => 'required|numeric',
            'notes' => 'required|string|max:255',
        ]);

        $tenant = \App\Models\Tenant::findOrFail($request->tenant_id);
        $amount = (float) $request->amount;

        DB::transaction(function () use ($tenant, $amount) {
            if ($amount >= 0) {
                $tenant->increment('qris_balance', $amount);
            } else {
                $tenant->decrement('qris_balance', abs($amount));
            }
        });

        return response()->json([
            'message' => 'Saldo QRIS merchant berhasil disesuaikan.',
            'qris_balance' => (float)$tenant->fresh()->qris_balance
        ]);
    }

    public function reconcileTransaction(Request $request)
    {
        $request->validate([
            'transaction_code' => 'required|exists:transactions,transaction_code',
        ]);

        $transaction = \App\Models\Transaction::where('transaction_code', $request->transaction_code)->firstOrFail();

        if ($transaction->status === 'completed') {
            return response()->json(['message' => 'Transaksi ini sudah selesai (completed). Saldo tidak perlu dikreditkan ulang.'], 400);
        }

        DB::transaction(function () use ($transaction) {
            $transaction->update(['status' => 'completed']);
            
            $posService = app(\App\Services\PosService::class);
            $posService->postCompletedPayment($transaction);

            // Increment tenant's QRIS balance
            $paymentRecord = $transaction->payments()->first();
            $isShared = $paymentRecord && isset($paymentRecord->payment_data['is_shared']) && $paymentRecord->payment_data['is_shared'];
            
            if ($isShared && $transaction->tenant) {
                $transaction->tenant->increment('qris_balance', (float) $transaction->total);
            }
        });

        return response()->json([
            'message' => 'Transaksi berhasil direkonsiliasi. Status diubah menjadi Completed dan saldo QRIS merchant telah dikreditkan.'
        ]);
    }
}
