<?php

namespace App\Http\Controllers\Api\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\{PpobProduct, PpobCategory, PpobPriceSetting, PpobTopup, Tenant, TenantPpobMutation};
use App\Services\DigiflazzService;
use Illuminate\Http\Request;

class PpobController extends Controller
{
    protected DigiflazzService $digiflazz;

    public function __construct(DigiflazzService $digiflazz)
    {
        $this->digiflazz = $digiflazz;
    }

    public function listTopups(Request $request)
    {
        $topups = PpobTopup::with('tenant:id,name')
            ->when($request->status, fn($q) => $q->where('status', $request->status))
            ->when($request->search, function($q) use ($request) {
                $q->where('reference', 'like', "%{$request->search}%")
                  ->orWhereHas('tenant', fn($t) => $t->where('name', 'like', "%{$request->search}%"));
            })
            ->latest()
            ->paginate($request->per_page ?? 25);

        return response()->json($topups);
    }

    public function approveTopup(Request $request, $id)
    {
        $topup = PpobTopup::findOrFail($id);

        if ($topup->status !== 'pending') {
            return response()->json(['message' => 'Topup ini sudah diproses.'], 422);
        }

        return \Illuminate\Support\Facades\DB::transaction(function () use ($topup, $request) {
            $tenant = $topup->tenant;
            $balanceBefore = $tenant->ppob_balance;
            $tenant->increment('ppob_balance', $topup->amount);
            $balanceAfter = $tenant->fresh()->ppob_balance;

            $mutation = TenantPpobMutation::create([
                'tenant_id'      => $tenant->id,
                'type'           => 'topup',
                'amount'         => $topup->amount,
                'balance_before' => $balanceBefore,
                'balance_after'  => $balanceAfter,
                'description'    => "Top Up Saldo PPOB (ACC Manual - Ref: {$topup->reference})",
                'reference_id'   => $topup->id,
                'reference_type' => PpobTopup::class,
            ]);

            $topup->update([
                'status'      => 'success',
                'approved_by' => $request->user()->id,
                'approved_at' => now(),
            ]);

            return response()->json([
                'message'      => 'Top up saldo PPOB berhasil disetujui.',
                'ppob_balance' => $balanceAfter,
                'topup'        => $topup->load('tenant:id,name'),
            ]);
        });
    }

    public function manualTopup(Request $request)
    {
        $data = $request->validate([
            'tenant_id'   => 'required|exists:tenants,id',
            'amount'      => 'required|numeric|min:0',
            'action'      => 'nullable|in:add,subtract,set',
            'description' => 'nullable|string|max:255',
        ]);

        $tenant = Tenant::findOrFail($data['tenant_id']);
        $amount = (float)$data['amount'];
        $action = $data['action'] ?? 'add';

        return \Illuminate\Support\Facades\DB::transaction(function () use ($tenant, $amount, $action, $data, $request) {
            $balanceBefore = $tenant->ppob_balance;
            
            if ($action === 'add') {
                $tenant->increment('ppob_balance', $amount);
                $diff = $amount;
            } elseif ($action === 'subtract') {
                $tenant->decrement('ppob_balance', $amount);
                $diff = -$amount;
            } else { // set
                $tenant->update(['ppob_balance' => $amount]);
                $diff = $amount - $balanceBefore;
            }
            
            $balanceAfter = $tenant->fresh()->ppob_balance;

            $topup = PpobTopup::create([
                'tenant_id'      => $tenant->id,
                'amount'         => $diff,
                'reference'      => 'ADJUST-' . strtoupper(uniqid()),
                'payment_method' => 'manual',
                'status'         => 'success',
                'approved_by'    => $request->user()->id,
                'approved_at'    => now(),
                'payment_data'   => ['note' => "Manual balance adjustment: action={$action}, target_amount={$amount}"],
            ]);

            $mutation = TenantPpobMutation::create([
                'tenant_id'      => $tenant->id,
                'type'           => $diff >= 0 ? 'topup' : 'deduction',
                'amount'         => abs($diff),
                'balance_before' => $balanceBefore,
                'balance_after'  => $balanceAfter,
                'description'    => $data['description'] ?: "Penyesuaian Saldo PPOB Manual oleh Superadmin ({$action})",
                'reference_id'   => $topup->id,
                'reference_type' => PpobTopup::class,
            ]);

            return response()->json([
                'message'      => 'Saldo berhasil disesuaikan secara manual.',
                'ppob_balance' => $balanceAfter,
                'topup'        => $topup,
            ]);
        });
    }

    public function categories()
    {
        return response()->json(PpobCategory::withCount('products')->orderBy('sort_order')->get());
    }

    public function storeCategory(Request $request)
    {
        $data = $request->validate([
            'name'       => 'required|string|max:100',
            'slug'       => 'required|string|unique:ppob_categories',
            'icon'       => 'nullable|string',
            'color'      => 'nullable|string|max:7',
            'sort_order' => 'integer',
        ]);
        return response()->json(PpobCategory::create($data), 201);
    }

    public function products(Request $request)
    {
        $products = PpobProduct::with('category', 'priceSettings')
            ->when($request->category_id, fn($q) => $q->where('category_id', $request->category_id))
            ->when($request->search, fn($q) => $q->where('name', 'like', "%{$request->search}%")
                ->orWhere('product_code', 'like', "%{$request->search}%"))
            ->when($request->is_active !== null, fn($q) => $q->where('is_active', $request->boolean('is_active')))
            ->paginate($request->per_page ?? 25);
        return response()->json($products);
    }

    public function syncProducts()
    {
        $results = $this->digiflazz->syncProducts();
        return response()->json(['message' => 'Sinkronisasi selesai.', 'results' => $results]);
    }

    public function checkBalance()
    {
        $balance = $this->digiflazz->checkBalance();
        return response()->json($balance);
    }

    /**
     * Atur harga jual PPOB global (untuk semua tenant) atau per tenant
     */
    public function setPrice(Request $request, PpobProduct $product)
    {
        $data = $request->validate([
            'tenant_id'  => 'nullable|exists:tenants,id',
            'sell_price' => 'required|numeric|min:0',
            'is_active'  => 'boolean',
        ]);

        $profit = $data['sell_price'] - $product->base_price - $product->admin_fee;

        $setting = PpobPriceSetting::updateOrCreate(
            ['ppob_product_id' => $product->id, 'tenant_id' => $data['tenant_id'] ?? null],
            ['sell_price' => $data['sell_price'], 'profit' => $profit, 'is_active' => $data['is_active'] ?? true]
        );

        return response()->json(['message' => 'Harga diatur.', 'setting' => $setting]);
    }

    /**
     * Atur harga massal berdasarkan margin % untuk semua produk dalam kategori
     */
    public function setBulkPrice(Request $request)
    {
        $data = $request->validate([
            'category_id'    => 'nullable|exists:ppob_categories,id',
            'margin_percent' => 'required|numeric|min:0|max:100',
            'tenant_id'      => 'nullable|exists:tenants,id',
        ]);

        $query = PpobProduct::query();
        if ($data['category_id']) $query->where('category_id', $data['category_id']);

        $count = 0;
        $query->each(function (PpobProduct $product) use ($data, &$count) {
            $baseTotal  = $product->base_price + $product->admin_fee;
            $sellPrice  = $baseTotal * (1 + $data['margin_percent'] / 100);
            $profit     = $sellPrice - $baseTotal;

            PpobPriceSetting::updateOrCreate(
                ['ppob_product_id' => $product->id, 'tenant_id' => $data['tenant_id'] ?? null],
                ['sell_price' => round($sellPrice), 'profit' => $profit, 'is_active' => true]
            );
            $count++;
        });

        return response()->json(['message' => "Harga {$count} produk berhasil diperbarui."]);
    }

    /**
     * Toggle aktif/nonaktif produk PPOB
     */
    public function toggleProduct(PpobProduct $product)
    {
        $product->update(['is_active' => !$product->is_active]);
        return response()->json(['message' => 'Status produk diperbarui.', 'product' => $product]);
    }

    public function handleCallback(Request $request)
    {
        \Illuminate\Support\Facades\Log::info('Digiflazz Callback Payload:', $request->all());
        $success = $this->digiflazz->handleCallback($request->all());
        return response()->json(['success' => $success]);
    }

    public function listTransactions(Request $request)
    {
        $transactions = \App\Models\PpobTransaction::with(['tenant:id,name', 'ppobProduct.category'])
            ->when($request->status, fn($q) => $q->where('status', $request->status))
            ->when($request->search, function($q) use ($request) {
                $q->where('ref_id', 'like', "%{$request->search}%")
                  ->orWhere('customer_no', 'like', "%{$request->search}%")
                  ->orWhereHas('tenant', fn($t) => $t->where('name', 'like', "%{$request->search}%"));
            })
            ->latest()
            ->paginate($request->per_page ?? 25);

        return response()->json($transactions);
    }
}
