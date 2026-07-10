<?php

namespace App\Http\Controllers\Api\Pos;

use App\Http\Controllers\Controller;
use App\Models\Debt;
use App\Models\DebtPayment;
use App\Models\CashRegister;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class PosDebtController extends Controller
{
    /**
     * Helper to resolve tenant ID from request context.
     */
    private function resolveTenantId(Request $request): int
    {
        return $request->user()->tenant_id;
    }

    /**
     * Helper to resolve branch ID from request context.
     */
    private function resolveBranchId(Request $request): int
    {
        return $request->user()->branch_id ?? 0;
    }

    /**
     * GET /api/pos/debts
     * List all debts for the current tenant.
     */
    public function index(Request $request)
    {
        $tenantId = $this->resolveTenantId($request);

        $query = Debt::with(['member:id,name,phone', 'transaction:id,transaction_code,total,created_at', 'payments'])
            ->where('tenant_id', $tenantId);

        // Filter status
        if ($request->has('status') && in_array($request->status, ['unpaid', 'partially_paid', 'paid'])) {
            $query->where('status', $request->status);
        } else {
            // By default, exclude fully paid debts unless requested
            $query->where('status', '!=', 'paid');
        }

        // Search member or code
        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('debt_code', 'like', "%{$search}%")
                  ->orWhereHas('member', function ($mq) use ($search) {
                      $mq->where('name', 'like', "%{$search}%")
                        ->orWhere('phone', 'like', "%{$search}%");
                  });
            });
        }

        $debts = $query->orderBy('created_at', 'desc')->get();

        return response()->json([
            'success' => true,
            'data' => $debts
        ]);
    }

    /**
     * POST /api/pos/debts/{id}/pay
     * Record a repayment for a specific debt.
     */
    public function pay(Request $request, $id)
    {
        $tenantId = $this->resolveTenantId($request);
        $branchId = $this->resolveBranchId($request);

        $debt = Debt::where('tenant_id', $tenantId)->findOrFail($id);

        if ($debt->status === 'paid') {
            return response()->json([
                'success' => false,
                'message' => 'Hutang/Kasbon ini sudah lunas.'
            ], 422);
        }

        $remaining = (float)$debt->amount - (float)$debt->paid_amount;

        $request->validate([
            'amount' => 'required|numeric|min:1|max:' . $remaining,
            'payment_method' => 'required|string|in:cash,transfer,qris',
            'notes' => 'nullable|string|max:500'
        ], [
            'amount.max' => 'Jumlah bayar tidak boleh melebihi sisa hutang (Rp ' . number_format($remaining, 0, ',', '.') . ').'
        ]);

        $amountToPay = (float)$request->amount;

        try {
            DB::transaction(function () use ($debt, $amountToPay, $request, $branchId) {
                // Update paid amount
                $debt->paid_amount += $amountToPay;

                // Determine new status
                if ($debt->paid_amount >= $debt->amount) {
                    $debt->status = 'paid';
                } else {
                    $debt->status = 'partially_paid';
                }
                $debt->save();

                // Record payment history
                DebtPayment::create([
                    'debt_id' => $debt->id,
                    'amount' => $amountToPay,
                    'payment_method' => $request->payment_method,
                    'payment_date' => now(),
                    'notes' => $request->notes
                ]);

                // Update cash register if method is cash
                if ($request->payment_method === 'cash') {
                    $register = CashRegister::where('branch_id', $branchId)->where('status', 'open')->first();
                    if ($register) {
                        $register->increment('total_cash_in', $amountToPay);
                    }
                }
            });

            return response()->json([
                'success' => true,
                'message' => 'Pembayaran kasbon berhasil dicatat.',
                'data' => $debt->load(['member:id,name,phone', 'transaction:id,transaction_code,total,created_at', 'payments'])
            ]);

        } catch (\Exception $e) {
            Log::error("Error processing debt payment: " . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Terjadi kesalahan saat memproses pembayaran.'
            ], 500);
        }
    }
}
