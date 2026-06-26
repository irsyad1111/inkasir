<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Supplier;
use Illuminate\Http\Request;

class SupplierController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('supplier_view', $user->custom_permissions)) {
                abort(403, 'Anda tidak memiliki akses ke data supplier.');
            }
        }
        $tenantId = $user->tenant_id;
        
        $suppliers = Supplier::where('tenant_id', $tenantId)
            ->when($request->search, function ($query, $search) {
                $query->where('name', 'like', "%{$search}%")
                      ->orWhere('contact_name', 'like', "%{$search}%")
                      ->orWhere('phone', 'like', "%{$search}%");
            })
            ->latest()
            ->paginate($request->per_page ?? 20);

        return response()->json($suppliers);
    }

    public function store(Request $request)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('supplier_create', $user->custom_permissions)) {
                abort(403, 'Anda tidak memiliki akses untuk menambah supplier.');
            }
        }
        $tenantId = $user->tenant_id;

        $data = $request->validate([
            'name' => 'required|string|max:150',
            'code' => 'nullable|string|max:50',
            'contact_name' => 'nullable|string|max:150',
            'phone' => 'nullable|string|max:30',
            'email' => 'nullable|email|max:100',
            'address' => 'nullable|string',
            'npwp' => 'nullable|string|max:50',
        ]);

        $data['tenant_id'] = $tenantId;
        $data['balance'] = 0;

        $supplier = Supplier::create($data);

        return response()->json(['message' => 'Pemasok berhasil ditambahkan.', 'supplier' => $supplier], 201);
    }

    public function show(Request $request, Supplier $supplier)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('supplier_view', $user->custom_permissions)) {
                abort(403, 'Anda tidak memiliki akses ke data supplier.');
            }
        }
        if ($supplier->tenant_id !== $user->tenant_id) {
            abort(403, 'Unauthorized');
        }
        return response()->json($supplier->load(['products', 'products.stocks']));
    }

    public function update(Request $request, Supplier $supplier)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('supplier_edit', $user->custom_permissions)) {
                abort(403, 'Anda tidak memiliki akses untuk mengubah supplier.');
            }
        }
        if ($supplier->tenant_id !== $user->tenant_id) {
            abort(403, 'Unauthorized');
        }

        $data = $request->validate([
            'name' => 'sometimes|string|max:150',
            'code' => 'nullable|string|max:50',
            'contact_name' => 'nullable|string|max:150',
            'phone' => 'nullable|string|max:30',
            'email' => 'nullable|email|max:100',
            'address' => 'nullable|string',
            'npwp' => 'nullable|string|max:50',
        ]);

        $supplier->update($data);

        return response()->json(['message' => 'Data Pemasok berhasil diperbarui.', 'supplier' => $supplier]);
    }

    public function destroy(Request $request, Supplier $supplier)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('supplier_delete', $user->custom_permissions)) {
                abort(403, 'Anda tidak memiliki akses untuk menghapus supplier.');
            }
        }
        if ($supplier->tenant_id !== $user->tenant_id) {
            abort(403, 'Unauthorized');
        }

        $supplier->delete();
        return response()->json(['message' => 'Pemasok berhasil dihapus.']);
    }
    
    public function listAll(Request $request)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            $hasAccess = is_array($user->custom_permissions) && (
                in_array('supplier_view', $user->custom_permissions) ||
                in_array('inventory_view', $user->custom_permissions) ||
                in_array('opname_view', $user->custom_permissions)
            );
            if (!$hasAccess) {
                abort(403, 'Anda tidak memiliki akses ke data supplier.');
            }
        }
        $tenantId = $user->tenant_id;
        $suppliers = Supplier::where('tenant_id', $tenantId)->get(['id', 'name', 'contact_name']);
        return response()->json($suppliers);
    }
}
