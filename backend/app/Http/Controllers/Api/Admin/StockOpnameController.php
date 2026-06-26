<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\{StockOpname, StockOpnameItem, Stock, StockMutation, Product};
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class StockOpnameController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('opname_view', $user->custom_permissions)) {
                abort(403, 'Anda tidak memiliki akses ke data stock opname.');
            }
        }
        $tenantId = $user->tenant_id;
        $opnames = StockOpname::with(['branch:id,name', 'user:id,name'])
            ->where('tenant_id', $tenantId)
            ->when($request->branch_id, fn($q) => $q->where('branch_id', $request->branch_id))
            ->when($request->status, fn($q) => $q->where('status', $request->status))
            ->latest()->paginate($request->per_page ?? 20);

        return response()->json($opnames);
    }

    /**
     * Inisiasi sesi opname baru. Sistem otomatis mengambil semua produk
     * beserta kuantitas saat ini dari database (system_quantity).
     */
    public function store(Request $request)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('opname_create', $user->custom_permissions)) {
                abort(403, 'Anda tidak memiliki akses untuk memulai sesi opname.');
            }
        }
        $data = $request->validate([
            'branch_id'    => 'required|exists:branches,id',
            'opname_date'  => 'required|date',
            'notes'        => 'nullable|string',
        ]);

        return DB::transaction(function () use ($data, $request) {
            $tenantId = $request->user()->tenant_id;

            $opname = StockOpname::create([
                'tenant_id'     => $tenantId,
                'branch_id'     => $data['branch_id'],
                'user_id'       => $request->user()->id,
                'opname_number' => 'OPN-' . strtoupper(Str::random(8)),
                'opname_date'   => $data['opname_date'],
                'status'        => 'in_progress',
                'notes'         => $data['notes'] ?? null,
            ]);

            // Auto-load all stocks for this branch (per produk & per varian)
            $stocks = Stock::with([
                'product:id,name,sku,barcode',
                'variant:id,name,value',
            ])->where('branch_id', $data['branch_id'])->get();

            foreach ($stocks as $stock) {
                $productName = $stock->product?->name ?? 'Produk Tidak Dikenal';
                // Jika stok milik varian, tambahkan nama varian sebagai penanda
                if ($stock->variant_id && $stock->variant) {
                    $variantLabel = trim($stock->variant->name . ' ' . $stock->variant->value);
                    $productName  = $productName . ' — ' . $variantLabel;
                }

                StockOpnameItem::create([
                    'stock_opname_id' => $opname->id,
                    'product_id'      => $stock->product_id,
                    'variant_id'      => $stock->variant_id,  // simpan untuk referensi relasi
                    'product_name'    => $productName,
                    'product_sku'     => $stock->product?->sku ?? '-',
                    'system_quantity' => $stock->quantity,
                    'actual_quantity' => null,
                    'difference'      => 0,
                ]);
            }

            return response()->json([
                'message' => 'Sesi opname dimulai.',
                'data' => $opname->load('items.product')
            ], 201);
        });
    }

    public function show(Request $request, StockOpname $stockOpname)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('opname_view', $user->custom_permissions)) {
                abort(403, 'Anda tidak memiliki akses ke data stock opname.');
            }
        }
        abort_if($stockOpname->tenant_id !== $user->tenant_id, 403);
        return response()->json($stockOpname->load([
            'items.product',
            'items.variant',   // relasi ke ProductVariant untuk tampilkan nama varian
            'branch',
            'user:id,name'
        ]));
    }

    /**
     * Simpan hitungan fisik untuk setiap item opname.
     */
    public function updateItems(Request $request, StockOpname $stockOpname)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('opname_edit', $user->custom_permissions)) {
                abort(403, 'Anda tidak memiliki akses untuk menginput data hasil opname.');
            }
        }
        abort_if($stockOpname->tenant_id !== $user->tenant_id, 403);
        abort_if($stockOpname->status !== 'in_progress', 422, 'Opname sudah selesai atau dibatalkan.');

        $data = $request->validate([
            'items'                    => 'required|array',
            'items.*.id'               => 'required|exists:stock_opname_items,id',
            'items.*.actual_quantity'  => 'required|numeric|min:0',
            'items.*.notes'            => 'nullable|string',
        ]);

        foreach ($data['items'] as $item) {
            $opnameItem = StockOpnameItem::findOrFail($item['id']);
            $diff = (float)$item['actual_quantity'] - (float)$opnameItem->system_quantity;
            $opnameItem->update([
                'actual_quantity' => $item['actual_quantity'],
                'difference'      => $diff,
                'notes'           => $item['notes'] ?? null,
            ]);
        }

        return response()->json(['message' => 'Data opname diperbarui.']);
    }

    /**
     * Finalisasi opname: adjust stok sesuai hitungan fisik.
     */
    public function complete(Request $request, StockOpname $stockOpname)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('opname_complete', $user->custom_permissions)) {
                abort(403, 'Anda tidak memiliki akses untuk menyelesaikan sesi opname.');
            }
        }
        abort_if($stockOpname->tenant_id !== $user->tenant_id, 403);
        abort_if($stockOpname->status !== 'in_progress', 422, 'Opname tidak bisa diselesaikan.');

        return DB::transaction(function () use ($request, $stockOpname) {
            $items = $stockOpname->items()->whereNotNull('actual_quantity')->get();

            foreach ($items as $item) {
                $stock = Stock::where('product_id', $item->product_id)
                    ->where('branch_id', $stockOpname->branch_id)
                    ->first();

                if (!$stock) continue;

                $diff = (float)$item->actual_quantity - (float)$item->system_quantity;
                if ($diff == 0) continue;

                // Adjust stock
                $before = (float)$stock->quantity;
                $after  = (float)$item->actual_quantity;
                $stock->update(['quantity' => $after]);

                // Record adjustment mutation
                StockMutation::create([
                    'product_id'      => $item->product_id,
                    'branch_id'       => $stockOpname->branch_id,
                    'user_id'         => $request->user()->id,
                    'type'            => 'opname',
                    'quantity'        => abs($diff),
                    'quantity_before' => $before,
                    'quantity_after'  => $after,
                    'notes'           => "Penyesuaian dari Opname #{$stockOpname->opname_number}. Selisih: {$diff}",
                    'reference_type'  => StockOpname::class,
                    'reference_id'    => $stockOpname->id,
                ]);
            }

            $stockOpname->update(['status' => 'completed']);
            return response()->json(['message' => 'Opname selesai. Stok telah disesuaikan.']);
        });
    }
}
