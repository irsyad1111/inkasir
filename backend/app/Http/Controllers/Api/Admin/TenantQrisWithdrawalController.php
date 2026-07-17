<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Tenant;
use App\Models\TenantQrisWithdrawal;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class TenantQrisWithdrawalController extends Controller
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

    public function index(Request $request)
    {
        $tenantId = $this->resolveTenantId($request);
        if (!$tenantId) {
            return response()->json(['message' => 'Tenant tidak ditemukan.'], 404);
        }

        $withdrawals = TenantQrisWithdrawal::where('tenant_id', $tenantId)
            ->orderBy('id', 'desc')
            ->get();

        return response()->json($withdrawals);
    }

    public function store(Request $request)
    {
        $tenantId = $this->resolveTenantId($request);
        if (!$tenantId) {
            return response()->json(['message' => 'Tenant tidak ditemukan.'], 404);
        }

        $tenant = Tenant::findOrFail($tenantId);

        if ($tenant->qris_status !== 'approved') {
            return response()->json(['message' => 'Layanan QRIS Anda belum aktif atau disetujui.'], 403);
        }

        // Jika toko belum mendaftarkan rekening permanen
        if (empty($tenant->withdraw_bank_name) || empty($tenant->withdraw_bank_account_number)) {
            $request->validate([
                'bank_name' => 'required|string|max:100',
                'bank_account_number' => 'required|string|max:50',
                'bank_account_name' => 'required|string|max:100',
            ]);

            // Validate using api.co.id Bank Validation service
            $validator = app(\App\Services\BankValidationService::class);
            $validation = $validator->validate(
                $request->bank_name,
                $request->bank_account_number,
                $request->bank_account_name
            );

            if (!$validation['success']) {
                return response()->json(['message' => $validation['message']], 422);
            }

            $tenant->update([
                'withdraw_bank_name' => $request->bank_name,
                'withdraw_bank_account_number' => $request->bank_account_number,
                'withdraw_bank_account_name' => $request->bank_account_name,
            ]);
        }

        $request->validate([
            'amount' => 'required|numeric|min:10000',
        ]);

        $amount = (float) $request->amount;
        $fee = (float) \App\Models\SystemSetting::getVal('qris_withdrawal_fee', 5000);
        $netAmount = max(0, $amount - $fee);

        if ($tenant->qris_balance < $amount) {
            return response()->json(['message' => 'Saldo QRIS tidak mencukupi untuk penarikan ini.'], 400);
        }

        // Cek apakah ada penarikan yang masih pending
        $hasPending = TenantQrisWithdrawal::where('tenant_id', $tenantId)
            ->where('status', 'pending')
            ->exists();

        if ($hasPending) {
            return response()->json(['message' => 'Anda masih memiliki permohonan penarikan yang sedang diproses.'], 400);
        }

        $withdrawal = DB::transaction(function () use ($tenant, $amount, $fee, $netAmount) {
            // Debit saldo
            $tenant->decrement('qris_balance', $amount);

            // Buat request dengan data rekening paten dari tenant
            return TenantQrisWithdrawal::create([
                'tenant_id' => $tenant->id,
                'amount' => $amount,
                'admin_fee' => $fee,
                'net_amount' => $netAmount,
                'bank_name' => $tenant->withdraw_bank_name,
                'bank_account_number' => $tenant->withdraw_bank_account_number,
                'bank_account_name' => $tenant->withdraw_bank_account_name,
                'status' => 'pending',
            ]);
        });

        return response()->json([
            'message' => 'Permohonan penarikan dana QRIS berhasil dikirim.',
            'withdrawal' => $withdrawal,
            'qris_balance' => (float)$tenant->fresh()->qris_balance
        ]);
    }

    public function requestChangeBankOtp(Request $request)
    {
        $tenantId = $this->resolveTenantId($request);
        if (!$tenantId) {
            return response()->json(['message' => 'Tenant tidak ditemukan.'], 404);
        }

        $tenant = Tenant::findOrFail($tenantId);

        // Send OTP via email to the tenant's email address
        $otpService = app(\App\Services\OtpService::class);
        $res = $otpService->send($tenant->email, 'email', 'change_withdrawal_bank');

        if (!$res['success']) {
            return response()->json(['message' => $res['message']], 422);
        }

        return response()->json([
            'message' => "Kode OTP perubahan bank berhasil dikirim ke email {$tenant->email}.",
            '_dev' => $res['_dev'] ?? null
        ]);
    }

    public function verifyChangeBankOtp(Request $request)
    {
        $tenantId = $this->resolveTenantId($request);
        if (!$tenantId) {
            return response()->json(['message' => 'Tenant tidak ditemukan.'], 404);
        }

        $tenant = Tenant::findOrFail($tenantId);

        $request->validate([
            'otp_code' => 'required|string|size:6',
            'bank_name' => 'required|string|max:100',
            'bank_account_number' => 'required|string|max:50',
            'bank_account_name' => 'required|string|max:100',
        ]);

        $otpService = app(\App\Services\OtpService::class);
        $res = $otpService->verify($tenant->email, 'email', $request->otp_code, 'change_withdrawal_bank');

        if (!$res['success']) {
            return response()->json(['message' => $res['message']], 422);
        }

        // Validate using api.co.id Bank Validation service
        $validator = app(\App\Services\BankValidationService::class);
        $validation = $validator->validate(
            $request->bank_name,
            $request->bank_account_number,
            $request->bank_account_name
        );

        if (!$validation['success']) {
            return response()->json(['message' => $validation['message']], 422);
        }

        // Update permanent bank
        $tenant->update([
            'withdraw_bank_name' => $request->bank_name,
            'withdraw_bank_account_number' => $request->bank_account_number,
            'withdraw_bank_account_name' => $request->bank_account_name,
        ]);

        return response()->json([
            'message' => 'Rekening penarikan berhasil diperbarui.',
            'withdraw_bank_name' => $tenant->withdraw_bank_name,
            'withdraw_bank_account_number' => $tenant->withdraw_bank_account_number,
            'withdraw_bank_account_name' => $tenant->withdraw_bank_account_name,
        ]);
    }

    public function availableBanks(Request $request)
    {
        $validator = app(\App\Services\BankValidationService::class);
        $banks = $validator->getAvailableBanks();
        return response()->json($banks);
    }
}
