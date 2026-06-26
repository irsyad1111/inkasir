<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\{Stock, StockBatch, StockMutation};
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class InventoryReportController extends Controller
{
    private function checkPermission(Request $request)
    {
        $user = $request->user();
        if ($user && !$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            $hasAccess = is_array($user->custom_permissions) && (
                in_array('inventory_view', $user->custom_permissions) ||
                in_array('product_view', $user->custom_permissions) ||
                in_array('opname_view', $user->custom_permissions)
            );
            if (!$hasAccess) {
                abort(403, 'Anda tidak memiliki akses ke data inventory.');
            }
        }
    }

    /**
     * Produk dengan stok di bawah atau sama dengan min_stock (perlu reorder).
     */
    public function reorderSuggestions(Request $request)
    {
        $this->checkPermission($request);
        $tenantId = $request->user()->tenant_id;
        $branchId = $request->user()->branch_id ?? $request->branch_id;

        $lowStocks = Stock::with(['product:id,name,sku,barcode,sell_price', 'branch:id,name'])
            ->whereHas('product', fn($q) => $q->where('tenant_id', $tenantId)->where('is_active', true))
            ->when($branchId, fn($q) => $q->where('branch_id', $branchId))
            ->whereColumn('quantity', '<=', 'min_stock')
            ->get()
            ->map(fn($stock) => [
                'product'      => $stock->product,
                'branch'       => $stock->branch,
                'quantity'     => (float)$stock->quantity,
                'min_stock'    => (float)$stock->min_stock,
                'deficit'      => (float)$stock->min_stock - (float)$stock->quantity,
            ]);

        return response()->json($lowStocks);
    }

    /**
     * Laporan produk mendekati kedaluwarsa (dalam X hari ke depan).
     */
    public function expiringItems(Request $request)
    {
        $this->checkPermission($request);
        $tenantId = $request->user()->tenant_id;
        $branchId = $request->user()->branch_id ?? $request->branch_id;
        $days     = (int)($request->days ?? 90);

        $expiring = StockBatch::with(['stock.product:id,name,sku,barcode', 'stock.branch:id,name'])
            ->whereHas('stock.product', fn($q) => $q->where('tenant_id', $tenantId))
            ->when($branchId, fn($q) => $q->whereHas('stock', fn($s) => $s->where('branch_id', $branchId)))
            ->whereNotNull('expired_at')
            ->where('current_quantity', '>', 0)
            ->where('expired_at', '<=', Carbon::now()->addDays($days))
            ->orderBy('expired_at', 'asc')
            ->get()
            ->filter(fn($batch) => !is_null($batch->stock))
            ->map(function($batch) {
                $expiredAt = Carbon::parse($batch->expired_at);
                return [
                    'batch_number'     => $batch->batch_number,
                    'product'          => $batch->stock->product,
                    'branch'           => $batch->stock->branch,
                    'current_quantity' => (float)$batch->current_quantity,
                    'expired_at'       => $expiredAt->format('Y-m-d'),
                    'days_left'        => (int)Carbon::now()->diffInDays($expiredAt, false),
                    'is_expired'       => $expiredAt->isPast(),
                ];
            })
            ->values();

        return response()->json($expiring);
    }

    /**
     * Klasifikasi produk fast-moving vs slow-moving berdasarkan 30 hari penjualan.
     */
    public function movingAnalysis(Request $request)
    {
        $this->checkPermission($request);
        $tenantId = $request->user()->tenant_id;
        $branchId = $request->user()->branch_id ?? $request->branch_id;
        $days     = (int)($request->days ?? 30);

        $mutations = StockMutation::selectRaw('product_id, branch_id, ABS(SUM(quantity)) as total_sold')
            ->where('type', 'sale')
            ->when($branchId, fn($q) => $q->where('branch_id', $branchId))
            ->whereHas('product', fn($q) => $q->where('tenant_id', $tenantId))
            ->where('created_at', '>=', Carbon::now()->subDays($days))
            ->groupBy('product_id', 'branch_id')
            ->with('product:id,name,sku')
            ->orderByDesc('total_sold')
            ->get();

        $fast   = $mutations->where('total_sold', '>=', 30)->values();
        $medium = $mutations->whereBetween('total_sold', [5, 29])->values();
        $slow   = $mutations->where('total_sold', '<', 5)->values();

        return response()->json([
            'period_days' => $days,
            'fast_moving'   => $fast,
            'medium_moving' => $medium,
            'slow_moving'   => $slow,
        ]);
    }

    /**
     * Riwayat mutasi stok untuk satu produk.
     */
    public function mutationHistory(Request $request)
    {
        $this->checkPermission($request);
        $tenantId = $request->user()->tenant_id;
        $branchId = $request->user()->branch_id ?? $request->branch_id;

        $mutations = StockMutation::with(['product:id,name', 'branch:id,name', 'user:id,name'])
            ->whereHas('product', fn($q) => $q->where('tenant_id', $tenantId))
            ->when($branchId, fn($q) => $q->where('branch_id', $branchId))
            ->when($request->product_id, fn($q) => $q->where('product_id', $request->product_id))
            ->when($request->type, fn($q) => $q->where('type', $request->type))
            ->when($request->start_date, fn($q) => $q->whereDate('created_at', '>=', $request->start_date))
            ->when($request->end_date, fn($q) => $q->whereDate('created_at', '<=', $request->end_date))
            ->latest()->paginate($request->per_page ?? 30);

        return response()->json($mutations);
    }

    /**
     * Daftar stok milik produk yang sudah dihapus (soft-deleted).
     */
    public function orphanedStocks(Request $request)
    {
        $this->checkPermission($request);
        $tenantId = $request->user()->tenant_id;
        $branchId = $request->user()->branch_id ?? $request->branch_id;

        $orphaned = Stock::with(['product' => fn($q) => $q->withTrashed(), 'branch:id,name'])
            ->whereHas('product', fn($q) => $q->withTrashed()->whereNotNull('deleted_at')->where('tenant_id', $tenantId))
            ->when($branchId, fn($q) => $q->where('branch_id', $branchId))
            ->get()
            ->map(fn($stock) => [
                'id'           => $stock->id,
                'product_id'   => $stock->product_id,
                'product_name' => $stock->product?->name ?? 'Tidak Dikenal',
                'product_sku'  => $stock->product?->sku ?? '-',
                'branch'       => $stock->branch,
                'quantity'     => (float)$stock->quantity,
                'deleted_at'   => $stock->product?->deleted_at?->format('Y-m-d H:i'),
            ]);

        return response()->json($orphaned);
    }

    /**
     * Hapus stok milik produk yang sudah dihapus.
     * Bila stock_id dikirim, hapus satu. Bila tidak, hapus semua orphan.
     */
    public function purgeOrphanedStocks(Request $request)
    {
        $this->checkPermission($request);
        $tenantId = $request->user()->tenant_id;
        $branchId = $request->user()->branch_id ?? $request->branch_id;
        $stockId  = $request->stock_id;

        $query = Stock::whereHas(
            'product', fn($q) => $q->withTrashed()->whereNotNull('deleted_at')->where('tenant_id', $tenantId)
        )->when($branchId, fn($q) => $q->where('branch_id', $branchId))
         ->when($stockId, fn($q) => $q->where('id', $stockId));

        $count = $query->count();
        $query->delete();

        return response()->json(['message' => "{$count} record stok berhasil dihapus."]);
    }
}
