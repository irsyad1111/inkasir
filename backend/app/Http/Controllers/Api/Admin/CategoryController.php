<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Category;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class CategoryController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || (!in_array('product_view', $user->custom_permissions) && !in_array('pos_access', $user->custom_permissions))) {
                return response()->json(['message' => 'Anda tidak memiliki akses ke kategori produk.'], 403);
            }
        }
        $tenantId = $request->user()->tenant_id;
        $categories = Category::where('tenant_id', $tenantId)
            ->when($request->search, fn($q) => $q->where('name', 'like', "%{$request->search}%"))
            ->orderByRaw('CASE WHEN sort_order = 0 OR sort_order IS NULL THEN 999999 ELSE sort_order END ASC')
            ->orderBy('name', 'asc')
            ->paginate($request->per_page ?? 20);

        return response()->json($categories);
    }

    public function store(Request $request)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('category_manage', $user->custom_permissions)) {
                return response()->json(['message' => 'Anda tidak memiliki akses untuk menambah kategori.'], 403);
            }
        }
        $tenantId = $request->user()->tenant_id;
        $data = $request->validate([
            'name'        => 'required|string|max:100',
            'slug'        => 'nullable|string|max:100',
            'parent_id'   => 'nullable|exists:categories,id',
            'image'       => 'nullable|string',
            'color'       => 'nullable|string|max:7',
            'sort_order'  => 'nullable|integer',
            'is_active'   => 'boolean',
        ]);

        $data['tenant_id'] = $tenantId;
        if (empty($data['slug'])) {
            $slug = Str::slug($data['name']);
            // Make sure slug is unique for this tenant
            $count = Category::where('tenant_id', $tenantId)->where('slug', 'like', $slug . '%')->count();
            $data['slug'] = $count ? "{$slug}-{$count}" : $slug;
        } else {
            $data['slug'] = Str::slug($data['slug']);
        }

        $category = Category::create($data);
        return response()->json(['message' => 'Kategori berhasil ditambahkan', 'category' => $category], 201);
    }

    public function update(Request $request, Category $category)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('category_manage', $user->custom_permissions)) {
                return response()->json(['message' => 'Anda tidak memiliki akses untuk mengubah kategori.'], 403);
            }
        }
        abort_if($category->tenant_id !== $request->user()->tenant_id, 403);
        $data = $request->validate([
            'name'        => 'required|string|max:100',
            'slug'        => 'nullable|string|max:100',
            'parent_id'   => 'nullable|exists:categories,id',
            'image'       => 'nullable|string',
            'color'       => 'nullable|string|max:7',
            'sort_order'  => 'nullable|integer',
            'is_active'   => 'boolean',
        ]);

        if (empty($data['slug'])) {
            $slug = Str::slug($data['name']);
            $count = Category::where('tenant_id', $category->tenant_id)
                ->where('id', '!=', $category->id)
                ->where('slug', 'like', $slug . '%')->count();
            $data['slug'] = $count ? "{$slug}-{$count}" : $slug;
        } else {
            $data['slug'] = Str::slug($data['slug']);
        }

        $category->update($data);
        return response()->json(['message' => 'Kategori berhasil diperbarui', 'category' => $category]);
    }

    public function destroy(Request $request, Category $category)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('category_manage', $user->custom_permissions)) {
                return response()->json(['message' => 'Anda tidak memiliki akses untuk menghapus kategori.'], 403);
            }
        }
        abort_if($category->tenant_id !== $request->user()->tenant_id, 403);
        
        // Prevent deletion if category has associated products
        $hasProducts = $category->products()->exists();
        if ($hasProducts) {
            return response()->json(['message' => 'Gagal menghapus kategori. Kategori ini sedang digunakan oleh beberapa produk.'], 400);
        }

        $category->delete();
        return response()->json(['message' => 'Kategori berhasil dihapus']);
    }

    public function listAll(Request $request)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || (!in_array('product_view', $user->custom_permissions) && !in_array('pos_access', $user->custom_permissions))) {
                return response()->json(['message' => 'Anda tidak memiliki akses ke kategori produk.'], 403);
            }
        }
        $tenantId = $request->user()->tenant_id;
        return response()->json(
            Category::where('tenant_id', $tenantId)
                ->where('is_active', true)
                ->orderByRaw('CASE WHEN sort_order = 0 OR sort_order IS NULL THEN 999999 ELSE sort_order END ASC')
                ->orderBy('name', 'asc')
                ->get(['id', 'name'])
        );
    }
}
