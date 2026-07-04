<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Mail\PurchaseOrderCreatedMail;
use App\Mail\PurchaseOrderReceivedMail;
use App\Models\{PurchaseOrder, PurchaseOrderItem, Stock, StockBatch, StockMutation, Product};
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

class PurchaseOrderController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('inventory_view', $user->custom_permissions)) {
                abort(403, 'Anda tidak memiliki akses ke data stok / PO.');
            }
        }
        $tenantId = $user->tenant_id;
        $orders = PurchaseOrder::with(['supplier:id,name', 'branch:id,name', 'user:id,name'])
            ->where('tenant_id', $tenantId)
            ->when($request->branch_id, fn($q) => $q->where('branch_id', $request->branch_id))
            ->when($request->status, fn($q) => $q->where('status', $request->status))
            ->when($request->supplier_id, fn($q) => $q->where('supplier_id', $request->supplier_id))
            ->latest()->paginate($request->per_page ?? 20);

        return response()->json($orders);
    }

    public function store(Request $request)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || (!in_array('inventory_create', $user->custom_permissions) && !in_array('po_create', $user->custom_permissions))) {
                abort(403, 'Anda tidak memiliki akses untuk membuat PO.');
            }
        }
        $data = $request->validate([
            'branch_id'     => 'required|exists:branches,id',
            'supplier_id'   => 'nullable|exists:suppliers,id',
            'order_date'    => 'required|date',
            'expected_date' => 'nullable|date',
            'notes'         => 'nullable|string',
            'items'                       => 'required|array|min:1',
            'items.*.product_id'          => 'required|exists:products,id',
            'items.*.variant_id'          => 'nullable|exists:product_variants,id',
            'items.*.quantity'            => 'required|integer|min:1',
            'items.*.unit_price'          => 'required|numeric|min:0',
            'items.*.discount'            => 'nullable|numeric|min:0',
        ]);

        return DB::transaction(function () use ($data, $request) {
            $tenantId = $request->user()->tenant_id;
            $subtotal = 0;

            $po = PurchaseOrder::create([
                'tenant_id'   => $tenantId,
                'branch_id'   => $data['branch_id'],
                'supplier_id' => $data['supplier_id'] ?? null,
                'user_id'     => $request->user()->id,
                'po_number'   => 'PO-' . strtoupper(Str::random(8)),
                'order_date'  => $data['order_date'],
                'expected_date' => $data['expected_date'] ?? null,
                'status'      => 'draft',
                'notes'       => $data['notes'] ?? null,
            ]);

            foreach ($data['items'] as $item) {
                $product   = Product::find($item['product_id']);
                $variantId = $item['variant_id'] ?? null;
                $discount  = $item['discount'] ?? 0;
                $lineSubtotal = ($item['unit_price'] - $discount) * $item['quantity'];
                $subtotal += $lineSubtotal;

                // Label varian untuk tampilan
                $variantLabel = null;
                if ($variantId) {
                    $variant = \App\Models\ProductVariant::find($variantId);
                    $variantLabel = $variant ? trim($variant->name . ' ' . $variant->value) : null;
                }

                PurchaseOrderItem::create([
                    'purchase_order_id' => $po->id,
                    'product_id'        => $item['product_id'],
                    'variant_id'        => $variantId,
                    'product_name'      => $product->name,
                    'variant_label'     => $variantLabel,
                    'quantity'          => (int) $item['quantity'],
                    'received_quantity' => 0,
                    'unit_price'        => $item['unit_price'],
                    'discount'          => $discount,
                    'subtotal'          => $lineSubtotal,
                ]);
            }

            $po->update(['subtotal' => $subtotal, 'total' => $subtotal]);

            // Kirim notifikasi email ke owner tenant
            $this->sendPoCreatedNotification($po->load(['items.product', 'supplier', 'branch', 'user']), $request->user());

            return response()->json(['message' => 'Purchase Order berhasil dibuat.', 'data' => $po->load('items.product')], 201);
        });
    }

    public function show(Request $request, PurchaseOrder $purchaseOrder)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('inventory_view', $user->custom_permissions)) {
                abort(403, 'Anda tidak memiliki akses ke data stok / PO.');
            }
        }
        abort_if($purchaseOrder->tenant_id !== $user->tenant_id, 403);
        return response()->json($purchaseOrder->load(['items.product', 'supplier', 'branch', 'user:id,name']));
    }

    public function update(Request $request, PurchaseOrder $purchaseOrder)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || (!in_array('inventory_edit', $user->custom_permissions) && !in_array('po_edit', $user->custom_permissions))) {
                abort(403, 'Anda tidak memiliki akses untuk mengubah PO.');
            }
        }
        abort_if($purchaseOrder->tenant_id !== $user->tenant_id, 403);
        abort_if(in_array($purchaseOrder->status, ['received', 'cancelled']), 422, 'PO yang sudah diterima atau dibatalkan tidak bisa diubah.');

        $data = $request->validate([
            'status'        => 'sometimes|in:draft,ordered,cancelled',
            'notes'         => 'nullable|string',
            'expected_date' => 'nullable|date',
        ]);

        $purchaseOrder->update($data);
        return response()->json(['message' => 'PO diperbarui.', 'data' => $purchaseOrder]);
    }

    /**
     * Receive goods: update stock, create FIFO batch, and record mutation.
     */
    public function receive(Request $request, PurchaseOrder $purchaseOrder)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || (!in_array('inventory_edit', $user->custom_permissions) && !in_array('po_receive', $user->custom_permissions))) {
                abort(403, 'Anda tidak memiliki akses untuk menerima barang PO.');
            }
        }
        abort_if($purchaseOrder->tenant_id !== $user->tenant_id, 403);
        abort_if($purchaseOrder->status === 'received', 422, 'PO sudah pernah diterima.');
        abort_if($purchaseOrder->status === 'cancelled', 422, 'PO yang dibatalkan tidak dapat diterima.');

        $data = $request->validate([
            'items'                  => 'required|array',
            'items.*.id'             => 'required|exists:purchase_order_items,id',
            'items.*.received_qty'   => 'required|numeric|min:0',
            'items.*.expired_at'     => 'nullable|date',
        ]);

        return DB::transaction(function () use ($data, $request, $purchaseOrder) {
            $userId  = $request->user()->id;
            $branchId = $purchaseOrder->branch_id;
            $allReceived = true;
            $anyReceived = false;

            foreach ($data['items'] as $itemData) {
                $poItem = PurchaseOrderItem::findOrFail($itemData['id']);
                $receivedQty = (float)$itemData['received_qty'];

                if ($receivedQty <= 0) { $allReceived = false; continue; }

                $anyReceived = true;
                $poItem->update(['received_quantity' => $poItem->received_quantity + $receivedQty]);
                if ($poItem->received_quantity < $poItem->quantity) $allReceived = false;

                // Get or create Stock record — variant-aware
                $stockQuery = ['product_id' => $poItem->product_id, 'branch_id' => $branchId];
                if ($poItem->variant_id) {
                    $stockQuery['variant_id'] = $poItem->variant_id;
                }
                $stock = Stock::firstOrCreate($stockQuery, ['quantity' => 0, 'min_stock' => 0]);

                $quantityBefore = (float)$stock->quantity;
                $quantityAfter  = $quantityBefore + $receivedQty;
                $stock->update(['quantity' => $quantityAfter]);

                // Update base price (harga modal) pada varian atau produk secara dinamis
                if ($poItem->variant_id) {
                    $variant = \App\Models\ProductVariant::find($poItem->variant_id);
                    if ($variant) {
                        $variant->update(['base_price' => $poItem->unit_price]);
                    }
                } else {
                    $product = \App\Models\Product::find($poItem->product_id);
                    if ($product) {
                        $product->update(['base_price' => $poItem->unit_price]);
                    }
                }

                // Create FIFO Batch
                $batch = StockBatch::create([
                    'stock_id'         => $stock->id,
                    'batch_number'     => 'BATCH-' . strtoupper(Str::random(6)),
                    'expired_at'       => $itemData['expired_at'] ?? null,
                    'initial_quantity' => $receivedQty,
                    'current_quantity' => $receivedQty,
                    'unit_cost'        => $poItem->unit_price,
                ]);

                // Record mutation
                StockMutation::create([
                    'product_id'      => $poItem->product_id,
                    'branch_id'       => $branchId,
                    'user_id'         => $userId,
                    'stock_batch_id'  => $batch->id,
                    'type'            => 'purchase',
                    'quantity'        => $receivedQty,
                    'quantity_before' => $quantityBefore,
                    'quantity_after'  => $quantityAfter,
                    'base_price'      => $poItem->unit_price,
                    'notes'           => "Diterima dari PO #{$purchaseOrder->po_number}",
                    'reference_type'  => PurchaseOrder::class,
                    'reference_id'    => $purchaseOrder->id,
                ]);
            }

            if ($anyReceived) {
                $purchaseOrder->update([
                    'status'        => $allReceived ? 'received' : 'partial',
                    'received_date' => now()->toDateString(),
                ]);

                // Kirim notifikasi email ke owner tenant
                $purchaseOrder->load(['items.product', 'supplier', 'branch', 'user']);
                $this->sendPoReceivedNotification($purchaseOrder, $request->user(), $allReceived);
            }

            return response()->json(['message' => 'Penerimaan barang berhasil dicatat.', 'data' => $purchaseOrder->load('items')]);
        });
    }

    /**
     * Kirim email notifikasi Purchase Order baru ke owner tenant.
     * Menggunakan mailer 'notifications' (SMTP terpisah dari OTP).
     */
    private function sendPoCreatedNotification(PurchaseOrder $po, $requestUser): void
    {
        try {
            $ownerInfo = $this->getTenantOwnerInfo($requestUser->tenant_id);
            if (!$ownerInfo) {
                Log::warning("[PO Notification] Email owner tidak ditemukan untuk tenant_id={$requestUser->tenant_id}");
                return;
            }

            Mail::mailer('notifications')
                ->to($ownerInfo['email'], $ownerInfo['name'])
                ->send(new PurchaseOrderCreatedMail($po, $ownerInfo['name']));

            Log::info("[PO Notification] Email PO Created #{$po->po_number} dikirim ke {$ownerInfo['email']}");
        } catch (\Exception $e) {
            Log::error("[PO Notification] Gagal mengirim email PO Created: " . $e->getMessage());
        }
    }

    /**
     * Kirim email notifikasi penerimaan barang PO ke owner tenant.
     * Menggunakan mailer 'notifications' (SMTP terpisah dari OTP).
     */
    private function sendPoReceivedNotification(PurchaseOrder $po, $requestUser, bool $fullyReceived): void
    {
        try {
            $ownerInfo = $this->getTenantOwnerInfo($requestUser->tenant_id);
            if (!$ownerInfo) {
                Log::warning("[PO Notification] Email owner tidak ditemukan untuk tenant_id={$requestUser->tenant_id}");
                return;
            }
            $receivedBy = $requestUser->name ?? 'Staff Gudang';

            Mail::mailer('notifications')
                ->to($ownerInfo['email'], $ownerInfo['name'])
                ->send(new PurchaseOrderReceivedMail($po, $ownerInfo['name'], $receivedBy, $fullyReceived));

            Log::info("[PO Notification] Email PO Received #{$po->po_number} dikirim ke {$ownerInfo['email']} (fully={$fullyReceived})");
        } catch (\Exception $e) {
            Log::error("[PO Notification] Gagal mengirim email PO Received: " . $e->getMessage());
        }
    }

    /**
     * Ambil email & nama owner dari tenant.
     * Prioritas: (1) user dengan role 'owner' di tenant, (2) email langsung di tabel tenants.
     */
    private function getTenantOwnerInfo(int $tenantId): ?array
    {
        // Cari user owner di tenant
        $ownerUser = \App\Models\User::where('tenant_id', $tenantId)
            ->whereHas('roles', fn($q) => $q->where('name', 'owner'))
            ->first();

        if ($ownerUser) {
            return ['email' => $ownerUser->email, 'name' => $ownerUser->name];
        }

        // Fallback: ambil email dari tenant langsung
        $tenant = \App\Models\Tenant::find($tenantId);
        if ($tenant && $tenant->email) {
            return ['email' => $tenant->email, 'name' => $tenant->name ?? 'Pemilik Toko'];
        }

        return null;
    }
}
