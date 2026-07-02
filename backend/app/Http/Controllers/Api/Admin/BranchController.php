<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Branch;
use Illuminate\Http\Request;

class BranchController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || (!in_array('branches_view', $user->custom_permissions) && !in_array('pos_access', $user->custom_permissions))) {
                abort(403, 'Anda tidak memiliki akses ke data cabang.');
            }
        }

        $tenantId = $user->tenant_id;
        $branches = Branch::where('tenant_id', $tenantId)
            ->with('pic')
            ->when($request->search, fn($q) => $q->where('name', 'like', "%{$request->search}%"))
            ->latest()
            ->paginate($request->per_page ?? 20);

        return response()->json($branches);
    }

    public function store(Request $request)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('branches_create', $user->custom_permissions)) {
                abort(403, 'Anda tidak memiliki akses untuk menambah cabang.');
            }
        }

        $tenantId = $user->tenant_id;
        
        $tenant = \App\Models\Tenant::find($tenantId);
        $sub = $tenant->activeSubscription()->with('plan')->first();
        
        $max = 1; // Default fallback for starter / no subscription
        if ($sub && $sub->plan) {
            $max = $sub->plan->max_branches;
        } else {
            $starterPlan = \App\Models\SubscriptionPlan::where('slug', 'starter')->first();
            if ($starterPlan) {
                $max = $starterPlan->max_branches;
            }
        }

        $count = Branch::where('tenant_id', $tenantId)->count();
        if ($count >= $max) {
            return response()->json(['message' => "Limitasi paket terlampaui. Maksimal outlet Anda adalah {$max}."], 422);
        }

        $data = $request->validate([
            'name' => 'required|string|max:100',
            'code' => 'nullable|string|max:50',
            'address' => 'nullable|string',
            'city' => 'nullable|string|max:100',
            'phone' => 'nullable|string|max:30',
            'pic_employee_id' => 'nullable|integer|exists:employees,id',
            'is_main' => 'boolean',
            'is_active' => 'boolean',
        ]);
        $data['tenant_id'] = $tenantId;

        // If this is set to main, unset others
        if ($request->is_main) {
            Branch::where('tenant_id', $tenantId)->update(['is_main' => false]);
        }

        $branch = Branch::create($data);
        return response()->json(['message' => 'Toko / Outlet berhasil ditambahkan', 'branch' => $branch], 201);
    }

    public function update(Request $request, Branch $branch)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('branches_edit', $user->custom_permissions)) {
                abort(403, 'Anda tidak memiliki akses untuk mengubah cabang.');
            }
        }

        abort_if($branch->tenant_id !== $user->tenant_id, 403);
        $data = $request->validate([
            'name' => 'required|string|max:100',
            'code' => 'nullable|string|max:50',
            'address' => 'nullable|string',
            'city' => 'nullable|string|max:100',
            'phone' => 'nullable|string|max:30',
            'pic_employee_id' => 'nullable|integer|exists:employees,id',
            'is_main' => 'boolean',
            'is_active' => 'boolean',
        ]);

        if ($request->is_main) {
            Branch::where('tenant_id', $branch->tenant_id)->where('id', '!=', $branch->id)->update(['is_main' => false]);
        }

        $branch->update($data);
        return response()->json(['message' => 'Toko / Outlet berhasil diperbarui', 'branch' => $branch]);
    }

    public function destroy(Request $request, Branch $branch)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('branches_delete', $user->custom_permissions)) {
                abort(403, 'Anda tidak memiliki akses untuk menghapus cabang.');
            }
        }

        abort_if($branch->tenant_id !== $user->tenant_id, 403);
        if ($branch->is_main) {
            return response()->json(['message' => 'Tidak bisa menghapus outlet utama'], 400);
        }
        $branch->delete();
        return response()->json(['message' => 'Toko / Outlet berhasil dihapus']);
    }

    public function listAll(Request $request)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            $hasAccess = is_array($user->custom_permissions) && (
                in_array('branches_view', $user->custom_permissions) ||
                in_array('pos_access', $user->custom_permissions) ||
                in_array('inventory_view', $user->custom_permissions) ||
                in_array('opname_view', $user->custom_permissions)
            );
            if (!$hasAccess) {
                abort(403, 'Anda tidak memiliki akses ke data cabang.');
            }
        }

        $tenantId = $user->tenant_id;
        return response()->json(Branch::where('tenant_id', $tenantId)->where('is_active', true)->get(['id', 'name', 'code']));
    }

    public function products(Request $request, Branch $branch)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || (!in_array('branches_view', $user->custom_permissions) && !in_array('pos_access', $user->custom_permissions))) {
                abort(403, 'Anda tidak memiliki akses ke data cabang.');
            }
        }

        abort_if($branch->tenant_id !== $user->tenant_id, 403);
        $tenantId = $user->tenant_id;
        
        $products = \App\Models\Product::where('tenant_id', $tenantId)
            ->with(['category', 'unit'])
            ->when($request->search, function($q) use ($request) {
                $q->where('name', 'like', "%{$request->search}%")
                  ->orWhere('sku', 'like', "%{$request->search}%");
            })
            ->latest()
            ->paginate($request->per_page ?? 10);

        foreach ($products->items() as $p) {
            $p->stock_quantity = $p->getStockForBranch($branch->id);
        }

        return response()->json($products);
    }

    public function employees(Request $request, Branch $branch)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || (!in_array('branches_view', $user->custom_permissions) && !in_array('pos_access', $user->custom_permissions))) {
                abort(403, 'Anda tidak memiliki akses ke data cabang.');
            }
        }

        abort_if($branch->tenant_id !== $user->tenant_id, 403);
        
        $employees = \App\Models\Employee::where('branch_id', $branch->id)
            ->when($request->search, function($q) use ($request) {
                $q->where('name', 'like', "%{$request->search}%")
                  ->orWhere('phone', 'like', "%{$request->search}%");
            })
            ->latest()
            ->paginate($request->per_page ?? 10);

        return response()->json($employees);
    }
}
