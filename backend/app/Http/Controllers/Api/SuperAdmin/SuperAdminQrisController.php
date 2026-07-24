<?php

namespace App\Http\Controllers\Api\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\TenantQrisRequest;
use App\Models\Tenant;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use App\Mail\QrisApprovedMail;
use App\Mail\QrisRejectedMail;

class SuperAdminQrisController extends Controller
{
    public function pendingCount()
    {
        $count = TenantQrisRequest::where('status', 'pending')->count();
        return response()->json(['total' => $count]);
    }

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
        
        $settings = $tenant->settings ?? [];
        $settings['payment_qris_shared_active'] = true;

        $tenant->update([
            'qris_status' => 'approved',
            'settings'    => $settings,
        ]);

        // Create Xendit Sub-account if Xendit is configured
        try {
            $xData = app(\App\Services\XenditPlatformService::class)->createSubAccount($tenant);
            if ($xData && !empty($xData['id'])) {
                $tenant->update([
                    'xendit_sub_account_id' => $xData['id'],
                    'xendit_sub_account_status' => 'active',
                ]);
            }
        } catch (\Exception $e) {
            \Log::error("Xendit sub-account creation failed: " . $e->getMessage());
        }

        $appName = \App\Models\SystemSetting::getVal('app_name') ?? env('APP_NAME', 'InKasir');

        // 1. Send Email Notification
        try {
            Mail::to($tenant->email)->send(new QrisApprovedMail(
                $qrisRequest->owner_name,
                $tenant->name,
                $appName
            ));
        } catch (\Exception $e) {
            \Log::error("QRIS Approval Email failed: " . $e->getMessage());
        }

        // 2. Send WhatsApp Notification
        $waMsg = "*AKTIVASI QRIS BERHASIL!*\n\n" .
                 "Halo *{$qrisRequest->owner_name}*,\n" .
                 "Selamat! Pendaftaran verifikasi identitas (E-KTP & Lokasi Usaha) toko *{$tenant->name}* Anda telah berhasil ditinjau dan *DISETUJUI* oleh Super Admin.\n\n" .
                 "Fitur *QRIS Terpusat (InKasir)* kini telah aktif sepenuhnya untuk toko Anda. Pelanggan Anda dapat langsung melakukan scan pembayaran QRIS di mesin kasir POS, dan dana pembayaran otomatis tercatat secara real-time di Saldo Toko Anda.\n\n" .
                 "Terima kasih,\n" .
                 "*Tim {$appName}*";
        $this->sendWhatsappNotification($tenant, $waMsg);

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

        $appName = \App\Models\SystemSetting::getVal('app_name') ?? env('APP_NAME', 'InKasir');

        // 1. Send Email Notification
        try {
            Mail::to($tenant->email)->send(new QrisRejectedMail(
                $qrisRequest->owner_name,
                $tenant->name,
                $request->rejection_reason,
                $appName
            ));
        } catch (\Exception $e) {
            \Log::error("QRIS Rejection Email failed: " . $e->getMessage());
        }

        // 2. Send WhatsApp Notification
        $waMsg = "*AKTIVASI QRIS DITOLAK*\n\n" .
                 "Halo *{$qrisRequest->owner_name}*,\n" .
                 "Terima kasih atas pengajuan verifikasi QRIS toko *{$tenant->name}* Anda.\n\n" .
                 "Sayang sekali, berkas pendaftaran Anda telah ditinjau dan dinyatakan *DITOLAK* karena alasan berikut:\n" .
                 "_\" {$request->rejection_reason} \"_\n\n" .
                 "Harap perbaiki data pendaftaran Anda (pastikan foto KTP asli dan bukti foto toko fisik terlihat jelas/tidak buram), lalu ajukan kembali formulir verifikasi Anda melalui halaman Pengaturan di panel web atau mobile.\n\n" .
                 "Terima kasih,\n" .
                 "*Tim {$appName}*";
        $this->sendWhatsappNotification($tenant, $waMsg);

        return response()->json([
            'message' => "Permohonan QRIS untuk Toko {$tenant->name} telah ditolak."
        ]);
    }

    private function sendWhatsappNotification(Tenant $tenant, string $message): void
    {
        try {
            $phone = $tenant->phone;
            $phone = preg_replace('/[^0-9]/', '', $phone);
            if (str_starts_with($phone, '0')) {
                $phone = '62' . substr($phone, 1);
            } elseif (str_starts_with($phone, '8')) {
                $phone = '62' . $phone;
            }

            $whatsappService = app(\App\Services\WhatsappService::class);
            $whatsappService->sendMessage(
                $phone,
                $message,
                'text',
                null,
                'superadmin'
            );
        } catch (\Exception $e) {
            \Log::error('SuperAdminQrisController WhatsApp notification failed: ' . $e->getMessage());
        }
    }
}
