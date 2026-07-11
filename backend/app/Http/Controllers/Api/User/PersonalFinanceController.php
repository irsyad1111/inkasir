<?php

namespace App\Http\Controllers\Api\User;

use App\Http\Controllers\Controller;
use App\Models\PersonalFinanceAccount;
use App\Models\PersonalFinanceTransaction;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;

class PersonalFinanceController extends Controller
{
    public function summary(Request $request)
    {
        $userId = $request->user()->id;
        $now = Carbon::now();
        $startOfMonth = $now->copy()->startOfMonth()->toDateString();
        $endOfMonth = $now->copy()->endOfMonth()->toDateString();

        // 1. Get Accounts
        $accounts = PersonalFinanceAccount::where('user_id', $userId)->get();
        $totalBalance = $accounts->sum('balance');

        // 2. Get monthly stats
        $stats = PersonalFinanceTransaction::where('user_id', $userId)
            ->whereBetween('transaction_date', [$startOfMonth, $endOfMonth])
            ->select('type', DB::raw('SUM(amount) as total'))
            ->groupBy('type')
            ->get()
            ->pluck('total', 'type');

        $totalIncome = $stats->get('income', 0);
        $totalExpense = $stats->get('expense', 0);

        // 3. Category distribution for budget rule (expense categories)
        $categories = PersonalFinanceTransaction::where('user_id', $userId)
            ->where('type', 'expense')
            ->whereBetween('transaction_date', [$startOfMonth, $endOfMonth])
            ->select('category', DB::raw('SUM(amount) as total'))
            ->groupBy('category')
            ->orderBy('total', 'desc')
            ->get();

        // 4. Recent transactions
        $recent = PersonalFinanceTransaction::with('account')
            ->where('user_id', $userId)
            ->orderBy('transaction_date', 'desc')
            ->orderBy('id', 'desc')
            ->limit(10)
            ->get();

        return response()->json([
            'success' => true,
            'data' => [
                'total_balance' => $totalBalance,
                'monthly_income' => $totalIncome,
                'monthly_expense' => $totalExpense,
                'accounts' => $accounts,
                'recent_transactions' => $recent,
                'category_expenses' => $categories,
            ]
        ]);
    }

    public function getAccounts(Request $request)
    {
        $accounts = PersonalFinanceAccount::where('user_id', $request->user()->id)->get();
        return response()->json([
            'success' => true,
            'data' => $accounts
        ]);
    }

    public function storeAccount(Request $request)
    {
        $request->validate([
            'name' => 'required|string|max:100',
            'balance' => 'nullable|numeric|min:0',
        ]);

        $account = PersonalFinanceAccount::create([
            'user_id' => $request->user()->id,
            'name' => $request->name,
            'balance' => $request->input('balance', 0),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Dompet berhasil dibuat.',
            'data' => $account
        ]);
    }

    public function getTransactions(Request $request)
    {
        $query = PersonalFinanceTransaction::with('account')
            ->where('user_id', $request->user()->id);

        if ($request->filled('month')) {
            $month = $request->month; // e.g. 2026-07
            $start = Carbon::parse($month)->startOfMonth()->toDateString();
            $end = Carbon::parse($month)->endOfMonth()->toDateString();
            $query->whereBetween('transaction_date', [$start, $end]);
        }

        if ($request->filled('type')) {
            $query->where('type', $request->type);
        }

        if ($request->filled('category')) {
            $query->where('category', $request->category);
        }

        $transactions = $query->orderBy('transaction_date', 'desc')
            ->orderBy('id', 'desc')
            ->paginate(30);

        return response()->json([
            'success' => true,
            'data' => $transactions
        ]);
    }

    public function storeTransaction(Request $request)
    {
        $request->validate([
            'account_id' => 'required|exists:personal_finance_accounts,id',
            'type' => 'required|in:income,expense',
            'amount' => 'required|numeric|min:0.01',
            'category' => 'required|string|max:100',
            'description' => 'nullable|string|max:255',
            'transaction_date' => 'required|date',
        ]);

        $account = PersonalFinanceAccount::where('user_id', $request->user()->id)
            ->where('id', $request->account_id)
            ->firstOrFail();

        DB::beginTransaction();
        try {
            // Create transaction
            $transaction = PersonalFinanceTransaction::create([
                'user_id' => $request->user()->id,
                'account_id' => $account->id,
                'type' => $request->type,
                'amount' => $request->amount,
                'category' => $request->category,
                'description' => $request->description,
                'transaction_date' => $request->transaction_date,
            ]);

            // Update balance
            if ($request->type === 'income') {
                $account->increment('balance', $request->amount);
            } else {
                $account->decrement('balance', $request->amount);
            }

            DB::commit();

            return response()->json([
                'success' => true,
                'message' => 'Transaksi berhasil dicatat.',
                'data' => $transaction->load('account')
            ]);
        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json([
                'success' => false,
                'message' => 'Gagal mencatat transaksi: ' . $e->getMessage()
            ], 500);
        }
    }

    public function destroyTransaction(Request $request, $id)
    {
        $transaction = PersonalFinanceTransaction::where('user_id', $request->user()->id)
            ->where('id', $id)
            ->firstOrFail();

        $account = PersonalFinanceAccount::where('user_id', $request->user()->id)
            ->where('id', $transaction->account_id)
            ->firstOrFail();

        DB::beginTransaction();
        try {
            // Revert balance
            if ($transaction->type === 'income') {
                $account->decrement('balance', $transaction->amount);
            } else {
                $account->increment('balance', $transaction->amount);
            }

            $transaction->delete();

            DB::commit();

            return response()->json([
                'success' => true,
                'message' => 'Transaksi berhasil dihapus.'
            ]);
        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json([
                'success' => false,
                'message' => 'Gagal menghapus transaksi: ' . $e->getMessage()
            ], 500);
        }
    }
}
