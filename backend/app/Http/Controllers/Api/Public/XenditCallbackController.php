<?php

namespace App\Http\Controllers\Api\Public;

use App\Http\Controllers\Controller;
use App\Models\Transaction;
use App\Models\SystemSetting;
use App\Services\PosService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class XenditCallbackController extends Controller
{
    protected $posService;

    public function __construct(PosService $posService)
    {
        $this->posService = $posService;
    }

    public function handleCallback(Request $request)
    {
        try {
            // Verify callback token for security
            $callbackToken = $request->header('x-callback-token');
            $expectedToken = SystemSetting::getVal('xendit_webhook_token');

            if ($expectedToken && $callbackToken !== $expectedToken) {
                Log::warning("Xendit Webhook: Invalid callback token received.");
                return response()->json(['message' => 'Unauthorized token'], 401);
            }

            $payload = $request->all();
            $event = $payload['event'] ?? null;

            Log::info("Xendit Webhook received event: {$event}");

            // 1. Handle Sub-Account events (account.created, account.updated)
            if (in_array($event, ['account.created', 'account.updated'])) {
                $subAccountData = $payload['data'] ?? [];
                $subAccountId = $subAccountData['id'] ?? null;
                $status = $subAccountData['status'] ?? null;

                if ($subAccountId) {
                    $tenant = \App\Models\Tenant::where('xendit_sub_account_id', $subAccountId)->first();
                    if ($tenant) {
                        $tenant->update([
                            'xendit_sub_account_status' => strtolower($status)
                        ]);
                        Log::info("Xendit Webhook: Updated Tenant ID {$tenant->id} status to {$status}");
                    }
                }

                return response()->json(['message' => 'Account webhook handled successfully']);
            }

            // 2. Handle Invoice Paid or QR Code Payment event
            // For QR Code payment events (qr.payment), fields are nested under 'data'
            // For legacy Invoice events, fields are at root level
            $data = ($event === 'qr.payment' && isset($payload['data']))
                ? $payload['data']
                : $payload;

            $invoiceId = $data['id'] ?? null;
            $qrId      = $data['qr_id'] ?? $data['qr_code_id'] ?? null;
            $externalId = $data['reference_id'] ?? $data['external_id'] ?? null;
            $status     = $data['status'] ?? null;

            Log::info("Xendit Webhook received: InvoiceID/PaymentID: {$invoiceId}, QRID: {$qrId}, ExternalID: {$externalId}, Status: {$status}");
            Log::debug("Xendit Webhook full data: " . json_encode($data));

            // Reference identifier is either $qrId (for QR payments) or $invoiceId (for invoice payments)
            $refId = $qrId ?? $invoiceId;

            if (!$refId || !$externalId) {
                Log::info("Xendit Webhook: Ignored generic/unhandled event. Event: {$event}. RefId: {$refId}, ExtId: {$externalId}");
                return response()->json(['message' => 'Ignored generic event'], 200); // Return 200 OK so Xendit stops retrying
            }


            if ($status === 'PAID' || $status === 'SETTLED' || $status === 'COMPLETED' || $status === 'SUCCEEDED') {
                // Find transaction by reference (Invoice/QR ID) or temp_ref (external_id)
                $transaction = Transaction::whereHas('payments', function ($q) use ($refId, $externalId) {
                    $q->where('reference', $refId)
                      ->orWhere('payment_data->temp_ref', $externalId);
                })->first();

                if (!$transaction) {
                    Log::warning("Xendit Webhook: Transaction not found for Ref: {$refId}, ExtID: {$externalId}");
                    return response()->json(['message' => 'Transaction not found'], 404);
                }

                if ($transaction->status === 'pending') {
                    // Update transaction status to completed
                    $transaction->update(['status' => 'completed']);

                    // Add funds to tenant's QRIS balance
                    $tenant = $transaction->tenant;
                    if ($tenant) {
                        $tenant->increment('qris_balance', (float) $transaction->total);
                    }

                    // Process post-completed logic (stock, etc.)
                    $this->posService->postCompletedPayment($transaction);

                    // Update payment record's real reference
                    $payment = $transaction->payments()->first();
                    if ($payment) {
                        $payData = $payment->payment_data ?? [];
                        
                        // Transfer platform fee if not already done
                        $gateway = $payData['gateway'] ?? 'xendit';
                        $adminFee = (float) ($payData['admin_fee'] ?? 0);
                        if ($gateway === 'xendit' && empty($payData['fee_transferred']) && $adminFee > 0 && $tenant) {
                            $xenditService = app(\App\Services\XenditPlatformService::class);
                            $xenditService->transferFee(
                                'FEE-' . $transaction->transaction_code,
                                $adminFee,
                                $tenant->xendit_sub_account_id
                            );
                            $payData['fee_transferred'] = true;
                        }

                        $payData['real_reference'] = $invoiceId; // payment event ID
                        $payment->update([
                            'reference' => $refId,
                            'payment_data' => $payData
                        ]);
                    }

                    Log::info("Xendit Webhook: Transaction Code {$transaction->transaction_code} successfully completed via webhook.");
                }

                return response()->json(['message' => 'Callback handled successfully']);
            }

            return response()->json(['message' => 'Ignored status: ' . $status]);
        } catch (\Exception $e) {
            Log::error("Xendit Webhook Exception: " . $e->getMessage());
            return response()->json(['message' => 'Webhook error', 'error' => $e->getMessage()], 500);
        }
    }
}
