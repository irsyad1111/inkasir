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
            $invoiceId = $payload['id'] ?? null;
            $externalId = $payload['external_id'] ?? null;
            $status = $payload['status'] ?? null;

            Log::info("Xendit Webhook received: InvoiceID: {$invoiceId}, ExternalID: {$externalId}, Status: {$status}");

            if (!$invoiceId || !$externalId) {
                Log::warning("Xendit Webhook: Missing invoiceId or externalId. Payload: " . json_encode($payload));
                return response()->json(['message' => 'Invalid webhook payload'], 400);
            }

            if ($status === 'PAID' || $status === 'SETTLED') {
                // Find transaction by reference (Invoice ID) or temp_ref (external_id)
                $transaction = Transaction::whereHas('payments', function ($q) use ($invoiceId, $externalId) {
                    $q->where('reference', $invoiceId)
                      ->orWhere('payment_data->temp_ref', $externalId);
                })->first();

                if (!$transaction) {
                    Log::warning("Xendit Webhook: Transaction not found for Invoice: {$invoiceId}, ExtID: {$externalId}");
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
                        $payData['real_reference'] = $invoiceId;
                        $payment->update([
                            'reference' => $invoiceId,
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
