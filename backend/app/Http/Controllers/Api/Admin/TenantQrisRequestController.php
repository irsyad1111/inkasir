<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Tenant;
use App\Models\TenantQrisRequest;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class TenantQrisRequestController extends Controller
{
    private function resolveTenantId(Request $request): ?int
    {
        $user = $request->user();
        $tenantId = $user->tenant_id;
        if (!$tenantId) {
            $employee = \App\Models\Employee::where('user_id', $user->id)->first();
            $tenantId = $employee?->tenant_id;
        }
        return $tenantId ? (int) $tenantId : null;
    }

    public function getStatus(Request $request)
    {
        $tenantId = $this->resolveTenantId($request);
        if (!$tenantId) {
            return response()->json(['message' => 'Tenant tidak ditemukan.'], 404);
        }

        $tenant = Tenant::findOrFail($tenantId);
        
        // Cek apakah ada pengajuan terakhir
        $lastRequest = TenantQrisRequest::where('tenant_id', $tenantId)
            ->latest()
            ->first();

        // Cari tahu apakah paket langganan aktif mendukung QRIS terpusat
        $activeSub = $tenant->activeSubscription()->with('plan')->first();
        $featuresSharedQris = $activeSub && $activeSub->plan ? (bool)$activeSub->plan->has_shared_qris : false;

        $qrisBalance = (float) $tenant->qris_balance;
        $pendingBalance = 0.0;
        $syncFailed = false;

        if ($tenant->xendit_sub_account_id && \App\Models\SystemSetting::getVal('xendit_api_key')) {
            $xendit = app(\App\Services\XenditPlatformService::class);
            $cashBal = $xendit->getBalance($tenant->xendit_sub_account_id, 'CASH');
            $holdingBal = $xendit->getBalance($tenant->xendit_sub_account_id, 'HOLDING');

            if ($cashBal !== null) {
                $qrisBalance = (float) $cashBal;
                $tenant->update(['qris_balance' => $qrisBalance]);
            } else {
                $syncFailed = true;
            }

            if ($holdingBal !== null) {
                $pendingBalance = (float) $holdingBal;
            } else {
                $syncFailed = true;
            }
        }

        return response()->json([
            'qris_status' => $tenant->qris_status,
            'qris_balance' => $qrisBalance,
            'pending_balance' => $pendingBalance,
            'balance_sync_failed' => $syncFailed,
            'qris_withdrawal_fee' => (float) \App\Models\SystemSetting::getVal('qris_withdrawal_fee', 5000),
            'features_shared_qris' => $featuresSharedQris,
            'withdraw_bank_name' => $tenant->withdraw_bank_name,
            'withdraw_bank_account_number' => $tenant->withdraw_bank_account_number,
            'withdraw_bank_account_name' => $tenant->withdraw_bank_account_name,
            'last_request' => $lastRequest ? [
                'id' => $lastRequest->id,
                'owner_name' => $lastRequest->owner_name,
                'ktp_number' => $lastRequest->ktp_number,
                'ktp_image' => $lastRequest->ktp_image ? asset('storage/' . $lastRequest->ktp_image) : null,
                'business_location' => $lastRequest->business_location,
                'business_image' => $lastRequest->business_image ? asset('storage/' . $lastRequest->business_image) : null,
                'status' => $lastRequest->status,
                'rejection_reason' => $lastRequest->rejection_reason,
                'created_at' => $lastRequest->created_at->format('Y-m-d H:i:s'),
            ] : null
        ]);
    }

    public function submitRequest(Request $request)
    {
        $tenantId = $this->resolveTenantId($request);
        if (!$tenantId) {
            return response()->json(['message' => 'Tenant tidak ditemukan.'], 404);
        }

        $tenant = Tenant::findOrFail($tenantId);

        // Validasi lisensi paket terlebih dahulu
        $activeSub = $tenant->activeSubscription()->with('plan')->first();
        $featuresSharedQris = $activeSub && $activeSub->plan ? (bool)$activeSub->plan->has_shared_qris : false;
        if (!$featuresSharedQris) {
            return response()->json(['message' => 'Paket lisensi Anda tidak mendukung fitur QRIS Terpusat. Silakan upgrade paket terlebih dahulu.'], 403);
        }

        if ($tenant->qris_status === 'pending' || $tenant->qris_status === 'approved') {
            return response()->json(['message' => 'Aktivasi QRIS Anda sedang diproses atau sudah aktif.'], 400);
        }

        $request->validate([
            'owner_name' => 'required|string|max:100',
            'ktp_number' => 'required|string|max:50',
            'ktp_image' => 'required|image|mimes:jpeg,png,jpg|max:2048',
            'business_location' => 'required|string',
            'business_image' => 'nullable|image|mimes:jpeg,png,jpg|max:2048',
        ]);

        $ktpPath = $request->file('ktp_image')->store("qris/ktp_tenant_{$tenantId}", 'public');
        
        $businessPath = null;
        if ($request->hasFile('business_image')) {
            $businessPath = $request->file('business_image')->store("qris/business_tenant_{$tenantId}", 'public');
        }

        $qrisRequest = TenantQrisRequest::create([
            'tenant_id' => $tenantId,
            'owner_name' => $request->owner_name,
            'ktp_number' => $request->ktp_number,
            'ktp_image' => $ktpPath,
            'business_location' => $request->business_location,
            'business_image' => $businessPath,
            'status' => 'pending',
        ]);

        $tenant->update(['qris_status' => 'pending']);

        return response()->json([
            'message' => 'Permohonan aktivasi QRIS berhasil dikirim. Harap tunggu verifikasi Super Admin.',
            'request' => $qrisRequest
        ]);
    }

    public function getBalanceHistory(Request $request)
    {
        $tenantId = $this->resolveTenantId($request);
        if (!$tenantId) {
            return response()->json(['message' => 'Tenant tidak ditemukan.'], 404);
        }

        $tenant = Tenant::find($tenantId);
        if ($tenant && $tenant->xendit_sub_account_id && \App\Models\SystemSetting::getVal('xendit_api_key')) {
            $xendit = app(\App\Services\XenditPlatformService::class);
            $res = $xendit->getTransactions($tenant->xendit_sub_account_id, ['limit' => 20]);
            if ($res && isset($res['data'])) {
                return response()->json($res['data']);
            }
        }

        // Fetch completed QRIS shared transactions for this tenant
        $qrisTx = \App\Models\Transaction::where('tenant_id', $tenantId)
            ->where('status', 'completed')
            ->whereHas('payments', function ($q) {
                $q->where('method', 'qris_shared')
                  ->orWhere(function($subQ) {
                      $subQ->whereJsonContains('payment_data->is_shared', true);
                  });
            })
            ->latest()
            ->take(50)
            ->get()
            ->map(function($tx) {
                return [
                    'id' => 'TX-' . $tx->id,
                    'type' => 'PAYMENT_IN',
                    'status' => 'SUCCESS',
                    'channel_category' => 'QRIS',
                    'reference_id' => $tx->transaction_code,
                    'amount' => (float) $tx->total,
                    'created' => $tx->created_at->format('Y-m-d\TH:i:s.000\Z'),
                    'description' => "Pembayaran QRIS Terpusat (Kasir / QR Order) - #{$tx->transaction_code}",
                ];
            });

        // Fetch withdrawals
        $withdrawals = \App\Models\TenantQrisWithdrawal::where('tenant_id', $tenantId)
            ->latest()
            ->take(50)
            ->get()
            ->map(function($wd) {
                $statusMap = [
                    'approved'   => 'SUCCESS',
                    'completed'  => 'SUCCESS',
                    'rejected'   => 'FAILED',
                    'processing' => 'PENDING',
                    'pending'    => 'PENDING',
                ];
                $mappedStatus = $statusMap[strtolower($wd->status)] ?? strtoupper($wd->status ?? 'SUCCESS');
                return [
                    'id' => 'WD-' . $wd->id,
                    'type' => 'WITHDRAWAL',
                    'status' => $mappedStatus,
                    'channel_category' => 'BANK_TRANSFER',
                    'reference_id' => 'WD-' . $wd->id,
                    'amount' => - (float) $wd->amount,
                    'created' => $wd->created_at->format('Y-m-d\TH:i:s.000\Z'),
                    'description' => "Penarikan Dana QRIS ke Bank {$wd->bank_name} ({$wd->bank_account_number}) - Status: " . strtoupper($wd->status),
                ];
            });

        $combined = $qrisTx->concat($withdrawals)->sortByDesc('created')->values();

        return response()->json($combined);
    }
}
