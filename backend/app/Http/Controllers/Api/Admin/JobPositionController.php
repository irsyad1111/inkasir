<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\JobPosition;
use Illuminate\Http\Request;

class JobPositionController extends Controller
{
    public function index(Request $request)
    {
        $tenantId = $request->user()->tenant_id;
        $positions = JobPosition::where('tenant_id', $tenantId)
            ->when($request->search, fn($q) => $q->where('name', 'like', "%{$request->search}%"))
            ->latest()
            ->paginate($request->per_page ?? 20);

        return response()->json($positions);
    }

    public function store(Request $request)
    {
        $tenantId = $request->user()->tenant_id;
        $data = $request->validate([
            'name' => 'required|string|max:100',
            'description' => 'nullable|string'
        ]);
        $data['tenant_id'] = $tenantId;

        $position = JobPosition::create($data);
        return response()->json(['message' => 'Jabatan ditambahkan', 'position' => $position], 201);
    }

    public function update(Request $request, JobPosition $job_position)
    {
        abort_if($job_position->tenant_id !== $request->user()->tenant_id, 403);
        $data = $request->validate([
            'name' => 'required|string|max:100',
            'description' => 'nullable|string'
        ]);
        $job_position->update($data);
        return response()->json(['message' => 'Jabatan diperbarui', 'position' => $job_position]);
    }

    public function destroy(Request $request, JobPosition $job_position)
    {
        abort_if($job_position->tenant_id !== $request->user()->tenant_id, 403);
        $job_position->delete();
        return response()->json(['message' => 'Jabatan dihapus']);
    }

    public function listAll(Request $request)
    {
        $tenantId = $request->user()->tenant_id;
        return response()->json(JobPosition::where('tenant_id', $tenantId)->get(['id', 'name']));
    }
}
