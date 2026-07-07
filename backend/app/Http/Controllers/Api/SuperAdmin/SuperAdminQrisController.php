<?php

namespace App\Http\Controllers\Api\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\TenantQrisRequest;
use App\Models\Tenant;
use Illuminate\Http\Request;

class SuperAdminQrisController extends Controller
{
    public function index(Request $request)
    {
        $requests = TenantQrisRequest::with('tenant')
            ->when($request->status, function ($q) use ($request) {
                $q->where('status', $request->status);
            })
            ->latest()
            ->paginate($request->per_page ?? 15);

        // Format URLs for images in the response
        $requests->getCollection()->transform(function ($item) {
            $item->ktp_image_url = $item->ktp_image ? asset('storage/' . $item->ktp_image) : null;
            $item->business_image_url = $item->business_image ? asset('storage/' . $item->business_image) : null;
            return $item;
        });

        return response()->json($requests);
    }

    public function approve($id)
    {
        $qrisRequest = TenantQrisRequest::findOrFail($id);
        
        if ($qrisRequest->status === 'approved') {
            return response()->json(['message' => 'Permohonan QRIS sudah disetujui sebelumnya.'], 400);
        }

        $qrisRequest->update(['status' => 'approved']);
        
        $tenant = Tenant::findOrFail($qrisRequest->tenant_id);
        $tenant->update(['qris_status' => 'approved']);

        return response()->json([
            'message' => "Permohonan QRIS untuk Toko {$tenant->name} berhasil disetujui. Fitur QRIS otomatis kini aktif!"
        ]);
    }

    public function reject(Request $request, $id)
    {
        $qrisRequest = TenantQrisRequest::findOrFail($id);

        if ($qrisRequest->status === 'approved') {
            return response()->json(['message' => 'Tidak bisa menolak permohonan yang sudah disetujui.'], 400);
        }

        $request->validate([
            'rejection_reason' => 'required|string|max:1000'
        ]);

        $qrisRequest->update([
            'status' => 'rejected',
            'rejection_reason' => $request->rejection_reason
        ]);

        $tenant = Tenant::findOrFail($qrisRequest->tenant_id);
        $tenant->update(['qris_status' => 'rejected']);

        return response()->json([
            'message' => "Permohonan QRIS untuk Toko {$tenant->name} telah ditolak."
        ]);
    }
}
