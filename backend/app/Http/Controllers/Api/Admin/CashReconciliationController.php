<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\CashRegister;
use App\Models\Transaction;
use App\Models\TransactionPayment;
use App\Models\Branch;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CashReconciliationController extends Controller
{
    /**
     * List semua sesi kas (cash register sessions) untuk tenant yang login.
     */
    public function index(Request $request)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('cash_reconciliation_view', $user->custom_permissions)) {
                abort(403, 'Anda tidak memiliki akses ke data rekonsiliasi kas.');
            }
        }
        $tenantId = $user->tenant_id;

        $sessions = CashRegister::with(['branch:id,name', 'user:id,name'])
            ->whereHas('branch', fn($q) => $q->where('tenant_id', $tenantId))
            ->when($request->branch_id, fn($q) => $q->where('branch_id', $request->branch_id))
            ->when($request->status, fn($q) => $q->where('status', $request->status))
            ->when($request->date_from, fn($q) => $q->whereDate('opened_at', '>=', $request->date_from))
            ->when($request->date_to, fn($q) => $q->whereDate('opened_at', '<=', $request->date_to))
            ->orderBy('opened_at', 'desc')
            ->paginate($request->per_page ?? 15);

        return response()->json($sessions);
    }

    /**
     * Detail rekonsiliasi satu sesi kas:
     * breakdown per metode pembayaran, total penjualan, selisih, dll.
     */
    public function show(Request $request, $id)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('cash_reconciliation_view', $user->custom_permissions)) {
                abort(403, 'Anda tidak memiliki akses ke data rekonsiliasi kas.');
            }
        }
        $tenantId = $user->tenant_id;

        $session = CashRegister::with(['branch:id,name', 'user:id,name'])
            ->whereHas('branch', fn($q) => $q->where('tenant_id', $tenantId))
            ->findOrFail($id);

        // Waktu sesi ini
        $from = $session->opened_at;
        $to   = $session->closed_at ?? now();

        // Ambil semua transaksi di branch ini dalam rentang waktu sesi
        $transactions = Transaction::where('branch_id', $session->branch_id)
            ->where('tenant_id', $tenantId)
            ->where('status', 'completed')
            ->whereBetween('created_at', [$from, $to])
            ->with(['payments'])
            ->get();

        // Breakdown per metode pembayaran
        $paymentBreakdown = [];
        foreach ($transactions as $trx) {
            foreach ($trx->payments as $payment) {
                $method = $payment->method;
                if (!isset($paymentBreakdown[$method])) {
                    $paymentBreakdown[$method] = ['method' => $method, 'count' => 0, 'total' => 0];
                }
                $paymentBreakdown[$method]['count']++;
                $paymentBreakdown[$method]['total'] += (float) $payment->amount;
            }
        }

        // Statistik transaksi
        $totalSales       = $transactions->sum('total');
        $totalDiscount    = $transactions->sum('discount_amount');
        $totalTax         = $transactions->sum('tax_amount');
        $totalCash        = $paymentBreakdown['cash']['total'] ?? 0;
        $totalNonCash     = $totalSales - $totalCash;
        $transactionCount = $transactions->count();

        // Hitung ekspektasi uang di laci (saldo kas)
        $expectedCash = (float)$session->opening_cash
            + $totalCash
            - (float)$session->total_cash_out;

        // Selisih: uang fisik nyata vs ekspektasi sistem
        $actualCash  = (float)($session->actual_cash ?? 0);
        $difference  = $session->status === 'closed' ? ($actualCash - $expectedCash) : null;

        return response()->json([
            'session' => $session,
            'summary' => [
                'transaction_count'  => $transactionCount,
                'total_sales'        => round($totalSales, 2),
                'total_discount'     => round($totalDiscount, 2),
                'total_tax'          => round($totalTax, 2),
                'total_cash'         => round($totalCash, 2),
                'total_non_cash'     => round($totalNonCash, 2),
                'expected_cash'      => round($expectedCash, 2),
                'actual_cash'        => $session->status === 'closed' ? round($actualCash, 2) : null,
                'difference'         => $difference !== null ? round($difference, 2) : null,
                'opening_cash'       => round((float)$session->opening_cash, 2),
                'total_cash_out'     => round((float)$session->total_cash_out, 2),
            ],
            'payment_breakdown' => array_values($paymentBreakdown),
            'transactions'      => $transactions->map(fn($t) => [
                'id'               => $t->id,
                'transaction_code' => $t->transaction_code,
                'created_at'       => $t->created_at,
                'total'            => (float)$t->total,
                'payments'         => $t->payments->map(fn($p) => [
                    'method' => $p->method,
                    'amount' => (float)$p->amount,
                ]),
            ]),
        ]);
    }

    /**
     * Summary harian - semua sesi yang dibuka pada tanggal tertentu per cabang.
     */
    public function dailySummary(Request $request)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('cash_reconciliation_view', $user->custom_permissions)) {
                abort(403, 'Anda tidak memiliki akses ke data rekonsiliasi kas.');
            }
        }
        $tenantId = $user->tenant_id;
        $date     = $request->date ?? now()->toDateString();

        $branches = Branch::where('tenant_id', $tenantId)->get(['id', 'name']);

        $result = $branches->map(function ($branch) use ($date, $tenantId) {
            $sessions = CashRegister::where('branch_id', $branch->id)
                ->whereDate('opened_at', $date)
                ->with('user:id,name')
                ->get();

            // Ambil transaksi hari ini di cabang ini
            $transactions = Transaction::where('branch_id', $branch->id)
                ->where('tenant_id', $tenantId)
                ->whereDate('created_at', $date)
                ->where('status', 'completed')
                ->with('payments')
                ->get();

            $totalSales = $transactions->sum('total');
            $cashTotal  = 0;
            $nonCash    = 0;

            foreach ($transactions as $trx) {
                foreach ($trx->payments as $p) {
                    if ($p->method === 'cash') {
                        $cashTotal += (float)$p->amount;
                    } else {
                        $nonCash += (float)$p->amount;
                    }
                }
            }

            $totalDifference = $sessions->sum(fn($s) => (float)($s->difference ?? 0));

            return [
                'branch'              => $branch,
                'sessions'            => $sessions,
                'transaction_count'   => $transactions->count(),
                'total_sales'         => round($totalSales, 2),
                'total_cash'          => round($cashTotal, 2),
                'total_non_cash'      => round($nonCash, 2),
                'total_difference'    => round($totalDifference, 2),
                'has_open_session'    => $sessions->where('status', 'open')->isNotEmpty(),
            ];
        });

        return response()->json([
            'date'     => $date,
            'branches' => $result,
        ]);
    }
}
