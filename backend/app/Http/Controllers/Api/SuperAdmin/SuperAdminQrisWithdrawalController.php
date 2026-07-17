<?php

namespace App\Http\Controllers\Api\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\TenantQrisWithdrawal;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class SuperAdminQrisWithdrawalController extends Controller
{
    public function index(Request $request)
    {
        $status = $request->query('status');
        
        $query = TenantQrisWithdrawal::with('tenant')
            ->orderBy('id', 'desc');

        if ($status) {
            $query->where('status', $status);
        }

        $withdrawals = $query->paginate($request->query('per_page', 15));

        return response()->json($withdrawals);
    }

    public function approve(Request $request, $id)
    {
        $withdrawal = TenantQrisWithdrawal::findOrFail($id);

        if ($withdrawal->status !== 'pending') {
            return response()->json(['message' => 'Permohonan penarikan ini sudah diproses.'], 400);
        }

        $tenant = $withdrawal->tenant;

        // Auto-process payout using Xendit XenPlatform if sub-account is available
        $receipt = null;
        $isAuto = false;
        if ($tenant && !empty($tenant->xendit_sub_account_id)) {
            $xendit = app(\App\Services\XenditPlatformService::class);
            
            $disbExternalId = 'WD-' . $withdrawal->id . '-' . time();
            $bankCode = $withdrawal->bank_name ?? '';
            $accountNumber = $withdrawal->bank_account_number ?? '';
            $accountName = $withdrawal->bank_account_name ?? '';

            if (empty($bankCode) || empty($accountNumber)) {
                return response()->json(['message' => 'Detail rekening bank tujuan penarikan tidak lengkap.'], 422);
            }

            // Execute payout on Xendit
            $disb = $xendit->createDisbursement(
                $tenant,
                $disbExternalId,
                (float) $withdrawal->net_amount, // Payout the net amount
                $bankCode,
                $accountName,
                $accountNumber
            );

            if (!$disb || empty($disb['id'])) {
                return response()->json(['message' => 'Gagal memproses pencairan dana otomatis via Xendit.'], 502);
            }

            // Transfer internal admin fee from sub-account to master account in Xendit
            if ($withdrawal->admin_fee > 0) {
                $transferRef = 'FEE-WD-' . $withdrawal->id . '-' . time();
                $xendit->transferFee($transferRef, (float) $withdrawal->admin_fee, $tenant->xendit_sub_account_id);
            }

            $receipt = 'Xendit Disbursement ID: ' . $disb['id'];
            $isAuto = true;
        }

        if (!$receipt) {
            $receipt = $request->payment_receipt;
            if ($request->hasFile('payment_receipt_file')) {
                $path = $request->file('payment_receipt_file')->store('qris_withdrawals', 'public');
                $receipt = $path;
            }
        }

        $withdrawal->update([
            'status' => $isAuto ? 'processing' : 'approved',
            'paid_at' => $isAuto ? null : now(),
            'payment_receipt' => $receipt ?? 'Transfer Manual #' . $withdrawal->id,
        ]);

        if (!$isAuto) {
            $this->dispatchWithdrawalNotifications($withdrawal, 'approved');
        }

        return response()->json([
            'message' => 'Permohonan penarikan QRIS berhasil disetujui.',
            'withdrawal' => $withdrawal
        ]);
    }

    public function reject(Request $request, $id)
    {
        $withdrawal = TenantQrisWithdrawal::findOrFail($id);

        if ($withdrawal->status !== 'pending') {
            return response()->json(['message' => 'Permohonan penarikan ini sudah diproses.'], 400);
        }

        $request->validate([
            'rejection_reason' => 'required|string|max:255',
        ]);

        DB::transaction(function () use ($withdrawal, $request) {
            // Kembalikan saldo ke tenant
            $tenant = $withdrawal->tenant;
            if ($tenant) {
                $tenant->increment('qris_balance', $withdrawal->amount);
            }

            // Update request
            $withdrawal->update([
                'status' => 'rejected',
                'rejection_reason' => $request->rejection_reason,
            ]);
        });

        $this->dispatchWithdrawalNotifications($withdrawal, 'rejected');

        return response()->json([
            'message' => 'Permohonan penarikan QRIS berhasil ditolak dan saldo dikembalikan.',
            'withdrawal' => $withdrawal
        ]);
    }

    public function adjustBalance(Request $request)
    {
        $request->validate([
            'tenant_id' => 'required|exists:tenants,id',
            'amount' => 'required|numeric',
            'notes' => 'required|string|max:255',
        ]);

        $tenant = \App\Models\Tenant::findOrFail($request->tenant_id);
        $amount = (float) $request->amount;

        DB::transaction(function () use ($tenant, $amount) {
            if ($amount >= 0) {
                $tenant->increment('qris_balance', $amount);
            } else {
                $tenant->decrement('qris_balance', abs($amount));
            }
        });

        return response()->json([
            'message' => 'Saldo QRIS merchant berhasil disesuaikan.',
            'qris_balance' => (float)$tenant->fresh()->qris_balance
        ]);
    }

    public function reconcileTransaction(Request $request)
    {
        $request->validate([
            'transaction_code' => 'required|exists:transactions,transaction_code',
        ]);

        $transaction = \App\Models\Transaction::where('transaction_code', $request->transaction_code)->firstOrFail();

        if ($transaction->status === 'completed') {
            return response()->json(['message' => 'Transaksi ini sudah selesai (completed). Saldo tidak perlu dikreditkan ulang.'], 400);
        }

        DB::transaction(function () use ($transaction) {
            $transaction->update(['status' => 'completed']);
            
            $posService = app(\App\Services\PosService::class);
            $posService->postCompletedPayment($transaction);

            // Increment tenant's QRIS balance
            $paymentRecord = $transaction->payments()->first();
            $isShared = $paymentRecord && isset($paymentRecord->payment_data['is_shared']) && $paymentRecord->payment_data['is_shared'];
            
            if ($isShared && $transaction->tenant) {
                $transaction->tenant->increment('qris_balance', (float) $transaction->total);
            }
        });

        return response()->json([
            'message' => 'Transaksi berhasil direkonsiliasi. Status diubah menjadi Completed dan saldo QRIS merchant telah dikreditkan.'
        ]);
    }

    public function dispatchWithdrawalNotifications(TenantQrisWithdrawal $withdrawal, string $status): void
    {
        $tenant = $withdrawal->tenant;
        if (!$tenant) return;

        $appName = \App\Models\SystemSetting::getVal('app_name') ?? env('APP_NAME', 'InKasir');
        $formattedAmount = "Rp " . number_format($withdrawal->amount, 0, ',', '.');

        $adminFee = (float) ($withdrawal->admin_fee ?: 0);
        $netAmount = (float) ($withdrawal->net_amount ?: $withdrawal->amount);
        $formattedFee = "Rp " . number_format($adminFee, 0, ',', '.');
        $formattedNet = "Rp " . number_format($netAmount, 0, ',', '.');

        // Prepare message templates
        if ($status === 'approved') {
            $title = "💸 Pencairan Saldo QRIS Sukses!";
            $body = "Dana penarikan saldo QRIS toko {$tenant->name} sebesar {$formattedAmount} (Bersih: {$formattedNet}) telah berhasil ditransfer.";
            
            $receiptVal = $withdrawal->payment_receipt;
            $receiptUrl = $receiptVal;
            if (!empty($receiptVal) && (str_contains($receiptVal, 'qris_withdrawals/') || str_ends_with(strtolower($receiptVal), '.jpg') || str_ends_with(strtolower($receiptVal), '.png') || str_ends_with(strtolower($receiptVal), '.jpeg'))) {
                $receiptUrl = asset('storage/' . $receiptVal);
            }

            $waMsg = "*PENCAIRAN SALDO QRIS BERHASIL!* 💸\n\n" .
                     "Halo pengelola toko *{$tenant->name}*,\n" .
                     "Pengajuan penarikan dana hasil pembayaran QRIS terpusat Anda telah *DISETUJUI*.\n\n" .
                     "• Nominal Penarikan Kotor: *{$formattedAmount}*\n" .
                     "• Biaya Admin: *{$formattedFee}*\n" .
                     "• Uang Bersih Diterima: *{$formattedNet}*\n" .
                     "• Bank Tujuan: *{$withdrawal->bank_name}*\n" .
                     "• No. Rekening: *{$withdrawal->bank_account_number}*\n" .
                     "• Atas Nama: *{$withdrawal->bank_account_name}*\n" .
                     "• Bukti Bayar/Transfer: *Tersedia secara aman di dalam dashboard aplikasi toko Anda*\n\n" .
                     "Dana telah ditransfer ke rekening bank terdaftar Anda. Harap periksa saldo rekening secara berkala.\n\n" .
                     "Terima kasih,\n" .
                     "*Tim {$appName}*";

            // Send Email
            try {
                \Illuminate\Support\Facades\Mail::to($tenant->email)->send(new \App\Mail\QrisWithdrawalApprovedMail(
                    $tenant->name,
                    $withdrawal->amount,
                    $adminFee,
                    $netAmount,
                    $withdrawal->bank_name,
                    $withdrawal->bank_account_number,
                    $receiptUrl ?? $withdrawal->payment_receipt ?? '',
                    $appName
                ));
            } catch (\Exception $e) {
                \Log::error("Qris Withdrawal Approved Email Failed: " . $e->getMessage());
            }

        } else {
            $title = "⚠️ Penarikan Saldo QRIS Ditolak";
            $body = "Pengajuan penarikan saldo QRIS toko {$tenant->name} sebesar {$formattedAmount} ditolak. Alasan: {$withdrawal->rejection_reason}";
            
            $waMsg = "*PENARIKAN SALDO QRIS DITOLAK* ⚠️\n\n" .
                     "Halo pengelola toko *{$tenant->name}*,\n" .
                     "Pengajuan penarikan dana hasil pembayaran QRIS terpusat Anda sebesar *{$formattedAmount}* dinyatakan *DITOLAK*.\n\n" .
                     "• Alasan Penolakan: \n" .
                     "_\" {$withdrawal->rejection_reason} \"_\n\n" .
                     "Dana nominal penarikan tersebut (termasuk biaya admin) telah *DIKEMBALIKAN* secara utuh ke saldo QRIS Toko Anda. Harap perbaiki info rekening tujuan dan ajukan kembali.\n\n" .
                     "Terima kasih,\n" .
                     "*Tim {$appName}*";

            // Send Email
            try {
                \Illuminate\Support\Facades\Mail::to($tenant->email)->send(new \App\Mail\QrisWithdrawalRejectedMail(
                    $tenant->name,
                    $withdrawal->amount,
                    $withdrawal->rejection_reason ?? '',
                    $appName
                ));
            } catch (\Exception $e) {
                \Log::error("Qris Withdrawal Rejected Email Failed: " . $e->getMessage());
            }
        }

        // Send FCM Push Notification to all users of the tenant
        try {
            $users = \App\Models\User::where('tenant_id', $tenant->id)->get();
            $firebase = app(\App\Services\FirebaseService::class);
            foreach ($users as $u) {
                if ($u->fcm_token) {
                    $firebase->sendNotification($u->fcm_token, $title, $body, [
                        'type' => 'qris_withdrawal',
                        'withdrawal_id' => (string) $withdrawal->id,
                        'status' => $withdrawal->status
                    ]);
                }
            }
        } catch (\Exception $e) {
            \Log::error("Qris Withdrawal FCM Notification Failed: " . $e->getMessage());
        }

        // Send WhatsApp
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
                $waMsg,
                'text',
                null,
                'superadmin'
            );
        } catch (\Exception $e) {
            \Log::error("Qris Withdrawal WhatsApp Notification Failed: " . $e->getMessage());
        }
    }

    public function sharedQrisTransactions(Request $request)
    {
        $status = $request->query('status');
        $tenantId = $request->query('tenant_id');
        $search = $request->query('search');

        // Base query for QRIS shared transactions
        $baseQuery = \App\Models\Transaction::whereHas('payments', function ($q) {
            $q->where('method', 'qris_shared')
              ->orWhere(function($subQ) {
                  $subQ->whereJsonContains('payment_data->is_shared', true);
              });
        });

        // Copy query for calculating summary statistics
        $statsQuery = clone $baseQuery;

        if ($tenantId) {
            $statsQuery->where('tenant_id', $tenantId);
        }

        if ($search) {
            $statsQuery->where(function ($q) use ($search) {
                $q->where('transaction_code', 'like', "%{$search}%")
                  ->orWhere('receipt_number', 'like', "%{$search}%")
                  ->orWhereHas('member', function ($mq) use ($search) {
                      $mq->where('name', 'like', "%{$search}%")
                        ->orWhere('phone', 'like', "%{$search}%");
                  })
                  ->orWhereHas('tenant', function ($tq) use ($search) {
                      $tq->where('name', 'like', "%{$search}%");
                  });
            });
        }

        $totalCount = (int) $statsQuery->count();
        $totalVolume = (float) $statsQuery->sum('total');

        $completedCount = (int) (clone $statsQuery)->where('status', 'completed')->count();
        $completedVolume = (float) (clone $statsQuery)->where('status', 'completed')->sum('total');

        $pendingCount = (int) (clone $statsQuery)->where('status', 'pending')->count();
        $pendingVolume = (float) (clone $statsQuery)->where('status', 'pending')->sum('total');

        // Now run query for paginated results
        $query = $baseQuery->with(['tenant', 'branch', 'cashier', 'member', 'payments', 'items'])
            ->orderBy('id', 'desc');

        if ($status) {
            $query->where('status', $status);
        }

        if ($tenantId) {
            $query->where('tenant_id', $tenantId);
        }

        if ($search) {
            $query->where(function ($q) use ($search) {
                $q->where('transaction_code', 'like', "%{$search}%")
                  ->orWhere('receipt_number', 'like', "%{$search}%")
                  ->orWhereHas('member', function ($mq) use ($search) {
                      $mq->where('name', 'like', "%{$search}%")
                        ->orWhere('phone', 'like', "%{$search}%");
                  })
                  ->orWhereHas('tenant', function ($tq) use ($search) {
                      $tq->where('name', 'like', "%{$search}%");
                  });
            });
        }

        $paginated = $query->paginate($request->query('per_page', 15));

        return response()->json([
            'summary' => [
                'total_count' => $totalCount,
                'total_volume' => $totalVolume,
                'completed_count' => $completedCount,
                'completed_volume' => $completedVolume,
                'pending_count' => $pendingCount,
                'pending_volume' => $pendingVolume,
            ],
            'transactions' => $paginated
        ]);
    }

    public function pendingCount(Request $request)
    {
        $count = TenantQrisWithdrawal::where('status', 'pending')->count();
        return response()->json(['total' => $count]);
    }
}
