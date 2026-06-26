<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\{Stock, StockMutation, Product, ProductVariant};
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class StockAdjustmentController extends Controller
{
    private function checkPermission(Request $request, string $action)
    {
        $user = $request->user();
        if ($user && !$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            $permission = $action === 'write' ? 'inventory_edit' : 'inventory_view';
            if (!is_array($user->custom_permissions) || !in_array($permission, $user->custom_permissions)) {
                abort(403, 'Anda tidak memiliki akses ke fitur penyesuaian stok.');
            }
        }
    }

    public function index(Request $request)
    {
        $this->checkPermission($request, 'read');
        $tenantId = $request->user()->tenant_id;
        $branchId = $request->user()->branch_id ?? $request->branch_id;

        // Kita ambil riwayat stock mutations yang bertipe 'adjustment' atau 'damage'
        $query = StockMutation::with(['product:id,name,sku,barcode', 'branch:id,name', 'user:id,name'])
            ->whereHas('product', fn($q) => $q->where('tenant_id', $tenantId))
            ->whereIn('type', ['adjustment', 'damage']);

        if ($branchId) {
            $query->where('branch_id', $branchId);
        }

        if ($request->product_id) {
            $query->where('product_id', $request->product_id);
        }

        if ($request->start_date) {
            $query->whereDate('created_at', '>=', $request->start_date);
        }

        if ($request->end_date) {
            $query->whereDate('created_at', '<=', $request->end_date);
        }

        $mutations = $query->latest()->paginate($request->per_page ?? 20);

        return response()->json($mutations);
    }

    public function store(Request $request)
    {
        $this->checkPermission($request, 'write');
        $user = $request->user();
        $tenantId = $user->tenant_id;

        $data = $request->validate([
            'product_id'   => 'required|exists:products,id',
            'branch_id'    => 'required|exists:branches,id',
            'variant_id'   => 'nullable|exists:product_variants,id',
            'type'         => 'required|in:add,subtract', // add = tambah stok, subtract = kurangi stok
            'quantity'     => 'required|numeric|gt:0',
            'reason'       => 'required|string', // Rusak, Kadaluarsa, Hilang, Koreksi, dll
            'notes'        => 'nullable|string',
        ]);

        // Verifikasi produk milik tenant
        $product = Product::where('id', $data['product_id'])
            ->where('tenant_id', $tenantId)
            ->firstOrFail();

        // Verifikasi varian jika dikirim
        $variant = null;
        if (!empty($data['variant_id'])) {
            $variant = ProductVariant::where('id', $data['variant_id'])
                ->where('product_id', $product->id)
                ->firstOrFail();
        }

        return DB::transaction(function () use ($data, $product, $variant, $user) {
            // Dapatkan atau buat baris stok
            $stock = Stock::where('product_id', $product->id)
                ->where('branch_id', $data['branch_id'])
                ->when($variant, fn($q) => $q->where('variant_id', $variant->id), fn($q) => $q->whereNull('variant_id'))
                ->first();

            if (!$stock) {
                $stock = Stock::create([
                    'product_id' => $product->id,
                    'branch_id'  => $data['branch_id'],
                    'variant_id' => $variant ? $variant->id : null,
                    'quantity'   => 0,
                    'min_stock'  => 0,
                ]);
            }

            $before = (float) $stock->quantity;
            $quantityDelta = (float) $data['quantity'];

            if ($data['type'] === 'subtract') {
                $after = $before - $quantityDelta;
                // Guard: Stok tidak boleh negatif jika track_stock aktif dan tidak diizinkan negatif
                if ($after < 0 && !$product->allow_negative_stock) {
                    $variantLabel = $variant ? " ({$variant->name} {$variant->value})" : '';
                    abort(422, "Stok {$product->name}{$variantLabel} tidak mencukupi untuk dikurangi. Sisa stok: {$before}");
                }
                $signedQty = -$quantityDelta;
                $mutationType = $data['reason'] === 'Rusak' ? 'damage' : 'adjustment';
            } else {
                $after = $before + $quantityDelta;
                $signedQty = $quantityDelta;
                $mutationType = 'adjustment';
            }

            // Update stok
            $stock->update(['quantity' => $after]);

            // Buat catatan notes yang rapi
            $variantText = $variant ? "[Varian: {$variant->name} {$variant->value}] " : '';
            $notesText = "{$variantText}[Alasan: {$data['reason']}]" . ($data['notes'] ? " " . $data['notes'] : '');

            // Catat mutasi stok
            $mutation = StockMutation::create([
                'product_id'      => $product->id,
                'branch_id'       => $data['branch_id'],
                'user_id'         => $user->id,
                'type'            => $mutationType,
                'quantity'        => $signedQty,
                'quantity_before' => $before,
                'quantity_after'  => $after,
                'base_price'      => $variant ? ($variant->base_price ?: $product->base_price) : $product->base_price,
                'notes'           => $notesText,
            ]);

            return response()->json([
                'message' => 'Penyesuaian stok berhasil disimpan.',
                'stock' => $stock,
                'mutation' => $mutation,
            ]);
        });
    }
}
