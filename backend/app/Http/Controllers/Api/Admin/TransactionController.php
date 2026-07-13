<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Transaction;
use Illuminate\Http\Request;

class TransactionController extends Controller
{
    private function resolveTenantId(Request $request): ?int
    {
        $user     = $request->user();
        $tenantId = $user->tenant_id;
        if (!$tenantId) {
            $employee = \App\Models\Employee::where('user_id', $user->id)->first();
            $tenantId = $employee?->tenant_id;
        }
        return $tenantId ? (int) $tenantId : null;
    }

    /**
     * GET /admin/transactions
     * Daftar transaksi dengan filter & pagination.
     */
    public function index(Request $request)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || (!in_array('report_view', $user->custom_permissions) && !in_array('pos_access', $user->custom_permissions) && !in_array('crm_view', $user->custom_permissions))) {
                abort(403, 'Anda tidak memiliki akses ke data transaksi.');
            }
        }
        $tenantId = $this->resolveTenantId($request);
        if (!$tenantId) {
            return response()->json(['message' => 'Tenant tidak ditemukan.'], 404);
        }

        $query = Transaction::with(['cashier:id,name', 'member:id,name', 'payments', 'items.product.unit'])
            ->where('tenant_id', $tenantId)
            ->orderBy('created_at', 'desc');

        // Filter pencarian
        if ($search = $request->input('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('transaction_code', 'like', "%{$search}%")
                  ->orWhere('receipt_number', 'like', "%{$search}%")
                  ->orWhereHas('member', fn($q2) => $q2->where('name', 'like', "%{$search}%"))
                  ->orWhereHas('cashier', fn($q2) => $q2->where('name', 'like', "%{$search}%"));
            });
        }

        // Filter status
        if ($status = $request->input('status')) {
            $query->where('status', $status);
        }

        // Filter tipe
        if ($type = $request->input('type')) {
            $query->where('type', $type);
        }

        // Filter tanggal
        if ($dateFrom = $request->input('date_from')) {
            $query->whereDate('created_at', '>=', $dateFrom);
        }
        if ($dateTo = $request->input('date_to')) {
            $query->whereDate('created_at', '<=', $dateTo);
        }

        // Filter cabang
        if ($branchId = $request->input('branch_id')) {
            $query->where('branch_id', $branchId);
        }

        // Filter member
        if ($memberId = $request->input('member_id')) {
            $query->where('member_id', $memberId);
        }

        $perPage = (int) $request->input('per_page', 20);
        $transactions = $query->paginate($perPage);

        return response()->json([
            'data'         => $transactions->items(),
            'total'        => $transactions->total(),
            'per_page'     => $transactions->perPage(),
            'current_page' => $transactions->currentPage(),
            'last_page'    => $transactions->lastPage(),
        ]);
    }

    /**
     * GET /admin/transactions/{id}
     * Detail satu transaksi + items + payments.
     */
    public function show(Request $request, $id)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || (!in_array('report_view', $user->custom_permissions) && !in_array('pos_access', $user->custom_permissions) && !in_array('crm_view', $user->custom_permissions))) {
                abort(403, 'Anda tidak memiliki akses ke data transaksi.');
            }
        }
        $tenantId = $this->resolveTenantId($request);
        if (!$tenantId) {
            return response()->json(['message' => 'Tenant tidak ditemukan.'], 404);
        }

        $transaction = Transaction::with([
            'cashier:id,name',
            'member:id,name,phone',
            'items.product.unit',
            'payments',
            'branch:id,name,address,phone',
        ])
        ->where('tenant_id', $tenantId)
        ->findOrFail($id);

        return response()->json($transaction);
    }

    /**
     * GET /admin/transactions/summary
     * Ringkasan statistik (total penjualan, jumlah transaksi, dll).
     */
    public function summary(Request $request)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || (!in_array('report_view', $user->custom_permissions) && !in_array('pos_access', $user->custom_permissions) && !in_array('crm_view', $user->custom_permissions))) {
                abort(403, 'Anda tidak memiliki akses ke data transaksi.');
            }
        }
        $tenantId = $this->resolveTenantId($request);
        if (!$tenantId) {
            return response()->json(['message' => 'Tenant tidak ditemukan.'], 404);
        }

        $query = Transaction::where('tenant_id', $tenantId)->where('type', 'sale')->where('status', 'completed');

        if ($dateFrom = $request->input('date_from')) {
            $query->whereDate('created_at', '>=', $dateFrom);
        }
        if ($dateTo = $request->input('date_to')) {
            $query->whereDate('created_at', '<=', $dateTo);
        }

        return response()->json([
            'total_transactions' => (clone $query)->count(),
            'total_revenue'      => (clone $query)->sum('total'),
            'total_tax'          => (clone $query)->sum('tax_amount'),
            'total_discount'     => (clone $query)->sum('discount_amount'),
        ]);
    }

    /**
     * DELETE /admin/transactions/{id}
     * Hapus transaksi.
     */
    public function destroy(Request $request, $id)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('report_view', $user->custom_permissions)) {
                abort(403, 'Anda tidak memiliki akses untuk menghapus transaksi.');
            }
        }
        $tenantId = $this->resolveTenantId($request);
        if (!$tenantId) {
            return response()->json(['message' => 'Tenant tidak ditemukan.'], 404);
        }

        $transaction = Transaction::where('tenant_id', $tenantId)->findOrFail($id);

        // Delete associated records to avoid orphan data
        $transaction->items()->delete();
        $transaction->payments()->delete();
        $transaction->pointHistory()->delete();
        $transaction->delete();

        return response()->json(['message' => 'Transaksi berhasil dihapus.']);
    }
}
