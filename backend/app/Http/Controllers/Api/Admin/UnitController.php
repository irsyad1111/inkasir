<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Unit;
use Illuminate\Http\Request;

class UnitController extends Controller
{
    public function listAll(Request $request)
    {
        $tenantId = $request->user()->tenant_id;
        $units = Unit::where('tenant_id', $tenantId)
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get(['id', 'name', 'abbreviation', 'sort_order']);

        return response()->json($units);
    }

    public function index(Request $request)
    {
        $tenantId = $request->user()->tenant_id;
        $units = Unit::where('tenant_id', $tenantId)
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get();
        return response()->json($units);
    }

    public function store(Request $request)
    {
        $request->validate([
            'name'         => 'required|string|max:100',
            'abbreviation' => 'required|string|max:20',
        ]);

        $unit = Unit::create([
            'tenant_id'   => $request->user()->tenant_id,
            'name'        => $request->name,
            'abbreviation'=> $request->abbreviation,
            'description' => $request->description,
            'is_active'   => $request->is_active ?? true,
        ]);

        return response()->json($unit, 201);
    }

    public function update(Request $request, Unit $unit)
    {
        $request->validate([
            'name'         => 'required|string|max:100',
            'abbreviation' => 'required|string|max:20',
        ]);

        $unit->update([
            'name'        => $request->name,
            'abbreviation'=> $request->abbreviation,
            'description' => $request->description,
            'is_active'   => $request->is_active ?? true,
        ]);

        return response()->json($unit);
    }

    public function destroy(Unit $unit)
    {
        $unit->delete();
        return response()->json(['message' => 'Satuan dihapus.']);
    }
}
