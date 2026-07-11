<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\RestaurantTable;
use App\Models\Transaction;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class RestaurantTableController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();
        $tenantId = $user->tenant_id;
        
        $sub = $user->tenant->activeSubscription()->with('plan')->first();
        if (!$sub || !$sub->plan || !$sub->plan->has_fnb_features) {
            return response()->json(['message' => 'Fitur F&B tidak tersedia di paket Anda.'], 403);
        }

        $tables = RestaurantTable::where('tenant_id', $tenantId)
            ->with('branch')
            ->when($request->branch_id, fn($q) => $q->where('branch_id', $request->branch_id))
            ->latest()
            ->get();

        // Get all pending transaction table numbers for this tenant
        $pendingTableNumbers = \App\Models\Transaction::where('tenant_id', $tenantId)
            ->where('status', 'pending')
            ->whereNotNull('table_number')
            ->pluck('table_number')
            ->map(fn($val) => strtolower(trim($val)))
            ->toArray();

        $tables->map(function ($table) use ($pendingTableNumbers) {
            $tableNameNormalized = strtolower(trim($table->name));
            if (in_array($tableNameNormalized, $pendingTableNumbers)) {
                $table->status = 'occupied';
            }
            return $table;
        });

        return response()->json([
            'success' => true,
            'data' => $tables
        ]);
    }

    public function store(Request $request)
    {
        $user = $request->user();
        $tenantId = $user->tenant_id;

        $sub = $user->tenant->activeSubscription()->with('plan')->first();
        if (!$sub || !$sub->plan || !$sub->plan->has_fnb_features) {
            return response()->json(['message' => 'Fitur F&B tidak tersedia di paket Anda.'], 403);
        }

        $request->validate([
            'name' => 'required|string|max:100',
            'branch_id' => 'nullable|integer|exists:branches,id',
        ]);

        $exists = RestaurantTable::where('tenant_id', $tenantId)
            ->where('branch_id', $request->branch_id)
            ->where('name', $request->name)
            ->exists();

        if ($exists) {
            return response()->json(['message' => 'Nama meja sudah terdaftar di cabang ini.'], 422);
        }

        $table = RestaurantTable::create([
            'tenant_id' => $tenantId,
            'branch_id' => $request->branch_id,
            'name' => $request->name,
            'qrcode_token' => Str::random(40),
            'status' => 'available',
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Meja berhasil ditambahkan.',
            'data' => $table
        ], 201);
    }

    public function updateStatus(Request $request, $id)
    {
        $user = $request->user();
        $tenantId = $user->tenant_id;

        $sub = $user->tenant->activeSubscription()->with('plan')->first();
        if (!$sub || !$sub->plan || !$sub->plan->has_fnb_features) {
            return response()->json(['message' => 'Fitur F&B tidak tersedia di paket Anda.'], 403);
        }

        $request->validate([
            'status' => 'required|string|in:available,occupied,reserved',
        ]);

        $table = RestaurantTable::where('tenant_id', $tenantId)->findOrFail($id);
        $table->update(['status' => $request->status]);

        return response()->json([
            'success' => true,
            'message' => 'Status meja berhasil diperbarui.',
            'data' => $table
        ]);
    }

    public function update(Request $request, $id)
    {
        $user = $request->user();
        $tenantId = $user->tenant_id;

        $sub = $user->tenant->activeSubscription()->with('plan')->first();
        if (!$sub || !$sub->plan || !$sub->plan->has_fnb_features) {
            return response()->json(['message' => 'Fitur F&B tidak tersedia di paket Anda.'], 403);
        }

        $table = RestaurantTable::where('tenant_id', $tenantId)->findOrFail($id);

        $request->validate([
            'name' => 'required|string|max:100',
            'branch_id' => 'nullable|integer|exists:branches,id',
            'status' => 'required|string|in:available,occupied,reserved',
        ]);

        $exists = RestaurantTable::where('tenant_id', $tenantId)
            ->where('branch_id', $request->branch_id)
            ->where('name', $request->name)
            ->where('id', '!=', $id)
            ->exists();

        if ($exists) {
            return response()->json(['message' => 'Nama meja sudah terdaftar di cabang ini.'], 422);
        }

        $table->update([
            'name' => $request->name,
            'branch_id' => $request->branch_id,
            'status' => $request->status,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Meja berhasil diperbarui.',
            'data' => $table
        ]);
    }

    public function destroy(Request $request, $id)
    {
        $user = $request->user();
        $tenantId = $user->tenant_id;

        $sub = $user->tenant->activeSubscription()->with('plan')->first();
        if (!$sub || !$sub->plan || !$sub->plan->has_fnb_features) {
            return response()->json(['message' => 'Fitur F&B tidak tersedia di paket Anda.'], 403);
        }

        $table = RestaurantTable::where('tenant_id', $tenantId)->findOrFail($id);
        $table->delete();

        return response()->json([
            'success' => true,
            'message' => 'Meja berhasil dihapus.'
        ]);
    }

    public function tableOrders(Request $request)
    {
        $user = $request->user();
        $tenantId = $user->tenant_id;
        $branchId = $request->branch_id;

        $sub = $user->tenant->activeSubscription()->with('plan')->first();
        if (!$sub || !$sub->plan || !$sub->plan->has_fnb_features) {
            return response()->json(['message' => 'Fitur F&B tidak tersedia di paket Anda.'], 403);
        }

        $orders = Transaction::with(['items', 'payments'])
            ->where('tenant_id', $tenantId)
            ->whereNotNull('table_number')
            ->where('status', 'pending')
            ->when($branchId, fn($q) => $q->where('branch_id', $branchId))
            ->latest()
            ->get();

        return response()->json([
            'success' => true,
            'data' => $orders
        ]);
    }

    public function confirmOrder(Request $request, $id)
    {
        $user = $request->user();
        $tenantId = $user->tenant_id;

        $sub = $user->tenant->activeSubscription()->with('plan')->first();
        if (!$sub || !$sub->plan || !$sub->plan->has_fnb_features) {
            return response()->json(['message' => 'Fitur F&B tidak tersedia di paket Anda.'], 403);
        }

        $transaction = Transaction::where('tenant_id', $tenantId)
            ->where('status', 'pending')
            ->findOrFail($id);

        $request->validate([
            'payment_method' => 'required|string',
            'paid_amount' => 'required|numeric|min:0',
        ]);

        $paid = (float) $request->paid_amount;
        $change = max(0, $paid - $transaction->total);

        // Update transaction status
        $transaction->update([
            'status' => 'completed',
            'paid_amount' => $paid,
            'change_amount' => $change,
            'user_id' => $user->id,
        ]);

        // Update payment method
        $payment = $transaction->payments()->first();
        if ($payment) {
            $payment->update([
                'method' => $request->payment_method,
                'amount' => $transaction->total,
            ]);
        }

        // Trigger stock deduction since transaction is completed
        foreach ($transaction->items as $item) {
            $product = $item->product;
            if ($product && $product->track_stock) {
                $stock = \App\Models\Stock::where('branch_id', $transaction->branch_id)
                    ->where('product_id', $product->id)
                    ->first();

                if ($stock) {
                    $before = (float) $stock->quantity;
                    $after = $before - (float) $item->quantity;

                    $stock->decrement('quantity', $item->quantity);
                    
                    \App\Models\StockMutation::create([
                        'tenant_id' => $tenantId,
                        'branch_id' => $transaction->branch_id,
                        'product_id' => $product->id,
                        'user_id' => $user->id,
                        'type' => 'sale',
                        'quantity' => -$item->quantity,
                        'quantity_before' => $before,
                        'quantity_after' => $after,
                        'base_price' => $product->base_price,
                        'reference_id' => $transaction->id,
                        'reference_type' => 'transaction',
                        'notes' => 'Penjualan QR Order Meja ' . $transaction->table_number,
                    ]);
                }
            }
        }

        return response()->json([
            'success' => true,
            'message' => 'Pesanan berhasil dikonfirmasi dan dibayar.',
            'data' => $transaction->load(['items', 'payments'])
        ]);
    }
}
