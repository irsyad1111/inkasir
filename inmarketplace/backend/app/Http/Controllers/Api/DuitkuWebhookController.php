<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Transaction;
use App\Models\TransactionPayment;
use App\Models\TransactionItem;
use App\Models\Stock;
use App\Models\StockMutation;
use App\Models\Member;
use App\Models\MemberPoint;
use App\Models\MemberPointConfig;
use App\Models\Tenant;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class DuitkuWebhookController extends Controller
{
    /**
     * Duitku QRIS Webhook endpoint
     */
    public function handleCallback(Request $request)
    {
        $merchantCode = $request->input('merchantCode');
        $amount = $request->input('amount');
        $merchantOrderId = $request->input('merchantOrderId');
        $productDetails = $request->input('productDetails');
        $additionalParam = $request->input('additionalParam');
        $paymentCode = $request->input('paymentCode');
        $resultCode = $request->input('resultCode');
        $reference = $request->input('reference');
        $signature = $request->input('signature');

        Log::info('Duitku callback received', $request->all());

        // Load the transaction first to resolve the tenant specific credentials
        $transaction = Transaction::where('transaction_code', $merchantOrderId)->first();

        if (!$transaction) {
            Log::error('Duitku callback: Transaction not found: ' . $merchantOrderId);
            return response('Transaction not found', 404);
        }

        // Resolve Tenant settings for Duitku credentials
        $tenant = Tenant::find($transaction->tenant_id);
        $tenantSettings = $tenant ? $tenant->settings : null;
        if (is_string($tenantSettings)) {
            $tenantSettings = json_decode($tenantSettings, true) ?? [];
        }
        if (!is_array($tenantSettings)) {
            $tenantSettings = [];
        }

        $apiKey = trim(
            $tenantSettings['duitku_integration']['api_key'] ??
            $tenantSettings['payment_duitku_api_key'] ??
            $tenantSettings['duitku_api_key'] ?? ''
        );


        // Verify signature (supports both SHA256/HMAC and MD5 callback types)
        $stringToSign = $merchantCode . $amount . $merchantOrderId;
        $expectedSigSha256 = hash_hmac('sha256', $stringToSign, $apiKey);
        $expectedSigMd5 = md5($merchantCode . $amount . $merchantOrderId . $apiKey);

        $isValid = hash_equals(strtolower($expectedSigSha256), strtolower($signature)) 
            || hash_equals(strtolower($expectedSigMd5), strtolower($signature));

        // Allow mock signatures for simulated / testing requests
        $isMock = ($request->header('X-Payment-Simulated') === 'true') || empty($apiKey);

        if (!$isMock && !$isValid) {
            Log::warning('Duitku callback signature mismatch', [
                'received' => $signature,
                'computed_sha256' => $expectedSigSha256,
                'computed_md5' => $expectedSigMd5
            ]);
            return response('Signature mismatch', 400);
        }

        // Check resultCode (00 is success)
        if ($resultCode !== '00' && !$isMock) {
            Log::info('Duitku callback result code is not success: ' . $resultCode);
            return response('OK');
        }

        // Process successful order
        try {
            DB::beginTransaction();

            if ($transaction->status !== 'pending') {
                Log::info('Duitku callback: Transaction already processed: ' . $merchantOrderId);
                DB::rollBack();
                return response('Transaction already processed');
            }

            // Update Transaction status
            $transaction->status = 'completed';
            $transaction->paid_amount = $transaction->total;
            $transaction->save();

            // Create Transaction Payment
            TransactionPayment::create([
                'transaction_id' => $transaction->id,
                'method' => 'qris_duitku',
                'amount' => $transaction->total,
                'reference' => $reference ?? 'REF-' . Str::upper(Str::random(10)),
                'payment_data' => $request->all()
            ]);

            // Adjust stock levels at the branch
            $branchId = $transaction->branch_id;
            $tenant = Tenant::find($transaction->tenant_id);

            foreach ($transaction->items as $item) {
                $product = $item->product;
                if ($product && $product->track_stock) {
                    $stock = Stock::where('product_id', $item->product_id)
                        ->where('branch_id', $branchId)
                        ->first();

                    if ($stock) {
                        $qtyBefore = floatval($stock->quantity);
                        $qtyAfter = $qtyBefore - floatval($item->quantity);
                        
                        $stock->quantity = $qtyAfter;
                        $stock->save();

                        // Log Stock Mutation
                        StockMutation::create([
                            'product_id' => $item->product_id,
                            'branch_id' => $branchId,
                            'user_id' => null, // e-commerce checkout
                            'type' => 'sale',
                            'quantity' => $item->quantity,
                            'quantity_before' => $qtyBefore,
                            'quantity_after' => $qtyAfter,
                            'base_price' => $item->base_price,
                            'reference_id' => $transaction->id,
                            'reference_type' => Transaction::class,
                            'notes' => 'Penjualan online InMarketplace #' . $transaction->transaction_code,
                        ]);

                        // Trigger TikTok Shop Real-time Stock Sync!
                        if ($tenant) {
                            try {
                                \App\Http\Controllers\Api\MarketplaceSyncController::syncProductStockToTikTok($tenant, $product, $branchId);
                            } catch (\Exception $ex) {
                                Log::error('TikTok real-time stock sync failed: ' . $ex->getMessage());
                            }
                        }
                    }
                }
            }

            // Calculate Member Points
            $member = $transaction->member;
            if ($member) {
                $config = MemberPointConfig::where('tenant_id', $transaction->tenant_id)->first();
                if ($config && $config->is_enabled) {
                    $earnedPoints = $config->calculatePoints($transaction->subtotal);
                    if ($earnedPoints > 0) {
                        $balanceBefore = floatval($member->total_points);
                        $balanceAfter = $balanceBefore + $earnedPoints;

                        $member->total_points = $balanceAfter;
                        $member->save();

                        MemberPoint::create([
                            'member_id' => $member->id,
                            'transaction_id' => $transaction->id,
                            'type' => 'earn',
                            'points' => $earnedPoints,
                            'balance_before' => $balanceBefore,
                            'balance_after' => $balanceAfter,
                            'notes' => 'Poin belanja online InMarketplace #' . $transaction->transaction_code,
                        ]);
                    }
                }

                // If points were redeemed, deduct them from member's balance
                if ($transaction->point_redeemed > 0) {
                    $balanceBefore = floatval($member->total_points);
                    $balanceAfter = $balanceBefore - floatval($transaction->point_redeemed);

                    $member->total_points = $balanceAfter;
                    $member->save();

                    MemberPoint::create([
                        'member_id' => $member->id,
                        'transaction_id' => $transaction->id,
                        'type' => 'redeem',
                        'points' => -floatval($transaction->point_redeemed),
                        'balance_before' => $balanceBefore,
                        'balance_after' => $balanceAfter,
                        'notes' => 'Penukaran poin belanja online InMarketplace #' . $transaction->transaction_code,
                    ]);
                }
            }

            DB::commit();

            // Sync completed transaction to InKasir
            try {
                \App\Services\InKasirSyncService::syncTransaction($transaction);
            } catch (\Exception $ex) {
                Log::warning('Outbound InKasir payment sync failed: ' . $ex->getMessage());
            }

            // Trigger InWhatsApp notifications asynchronously
            $this->sendWhatsAppNotification($transaction);

            return response('OK');

        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('Duitku callback processing failed: ' . $e->getMessage());
            return response('Internal Server Error', 500);
        }
    }

    /**
     * Send WhatsApp notification to Customer
     */
    private function sendWhatsAppNotification(Transaction $transaction)
    {
        $tenant = Tenant::find($transaction->tenant_id);
        if (!$tenant || !$tenant->hasModule('inwhatsapp')) {
            return;
        }

        // Get customer details from note
        $notes = $transaction->notes;
        preg_match('/Penerima: (.*) \((.*)\)/', $notes, $matches);
        
        $customerName = $matches[1] ?? 'Pelanggan';
        $customerPhone = $matches[2] ?? '';

        if (empty($customerPhone)) {
            return;
        }

        $phone = preg_replace('/^0/', '62', preg_replace('/[^0-9]/', '', $customerPhone));

        $inwhatsappUrl = \App\Models\SystemSetting::getVal('inwhatsapp_url') ?? env('INWHATSAPP_URL', 'http://localhost:5001');
        $inwhatsappApiKey = \App\Models\SystemSetting::getVal('inwhatsapp_api_key') ?? env('INWHATSAPP_API_KEY', 'inwhatsapp_secret');
        
        $settings = $tenant->settings;
        if (is_string($settings)) {
            $settings = json_decode($settings, true) ?? [];
        }
        if (!is_array($settings)) {
            $settings = [];
        }
        $customDelay = $settings['blast_delay'] ?? 5;

        $waMessage = "Halo *{$customerName}*,\n\n"
            . "Terima kasih! Pembayaran untuk pesanan online Anda dengan kode *#{$transaction->transaction_code}* sebesar *Rp " . number_format($transaction->total, 0, ',', '.') . "* telah kami terima secara otomatis.\n\n"
            . "Status Pesanan: *Sedang Diproses/Dikemas*\n\n"
            . "Kami akan segera memproses pengiriman produk Anda.\n\n"
            . "Salam,\n"
            . "*{$tenant->name}*";

        try {
            Http::withHeaders([
                'Authorization' => $inwhatsappApiKey,
            ])->post(rtrim($inwhatsappUrl, '/') . '/api/send', [
                'number'    => $phone,
                'message'   => $waMessage,
                'delay'     => $customDelay,
                'sessionId' => 'tenant_' . $tenant->id,
            ]);
        } catch (\Exception $e) {
            Log::error('Failed to send checkout success WhatsApp: ' . $e->getMessage());
        }
    }

    /**
     * High-end Glassmorphic Mock Checkout page for Local/Sandbox environment
     */
    public function mockCheckoutPage(Request $request)
    {
        $merchantOrderId = $request->query('merchantOrderId');
        $amount = $request->query('amount');
        $error = $request->query('error');

        $transaction = Transaction::where('transaction_code', $merchantOrderId)->first();
        if (!$transaction) {
            return response('Transaksi tidak ditemukan.', 404);
        }

        return view('mock-checkout', [
            'transaction' => $transaction,
            'merchantOrderId' => $merchantOrderId,
            'amount' => $amount,
            'error' => $error
        ]);
    }
}
