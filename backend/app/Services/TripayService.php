<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class TripayService
{
    /**
     * Get API credentials from input settings or fallback to database settings.
     */
    public function getCredentials(array $settings = []): array
    {
        $merchantCode = trim(
            $settings['tripay_merchant_code'] ??
            \App\Models\SystemSetting::getVal('tripay_merchant_code') ?? ''
        );
        $apiKey = trim(
            $settings['tripay_api_key'] ??
            \App\Models\SystemSetting::getVal('tripay_api_key') ?? ''
        );
        $privateKey = trim(
            $settings['tripay_private_key'] ??
            \App\Models\SystemSetting::getVal('tripay_private_key') ?? ''
        );
        
        $sandboxVal = $settings['tripay_sandbox'] ?? \App\Models\SystemSetting::getVal('tripay_sandbox') ?? '1';
        $sandbox = ($sandboxVal === '1' || $sandboxVal === 1 || $sandboxVal === true || $sandboxVal === 'true');

        return [
            'merchant_code' => $merchantCode,
            'api_key'       => $apiKey,
            'private_key'   => $privateKey,
            'sandbox'       => $sandbox,
        ];
    }

    /**
     * Create a Tripay transaction and return target redirect URL.
     */
    public function createInvoice(array $data, array $settings = []): array
    {
        $creds = $this->getCredentials($settings);

        if (empty($creds['merchant_code']) || empty($creds['api_key']) || empty($creds['private_key'])) {
            throw new \RuntimeException('Tripay Merchant Code, API Key, atau Private Key belum dikonfigurasi.');
        }

        $merchantOrderId = $data['merchantOrderId'];
        $paymentAmount   = (int) $data['paymentAmount'];
        $productDetails  = $data['productDetails'] ?? 'Payment';
        $email           = $data['email'] ?? 'customer@pos.local';
        $phoneNumber     = $data['phoneNumber'] ?? '08123456789';
        $customerName    = $data['customerName'] ?? 'Customer POS';
        $paymentMethod   = $data['paymentMethod'] ?? 'QRIS'; // Default to QRIS closed payment

        // Auto-fallback if the requested method (e.g., QRIS) is not enabled in Tripay
        if ($paymentMethod === 'tripay') {
            $channels = $this->getPaymentChannels($settings);
            $isRequestedActive = false;
            foreach ($channels as $ch) {
                if ($ch['code'] === $paymentMethod && ($ch['active'] ?? false)) {
                    $isRequestedActive = true;
                    break;
                }
            }
            if (!$isRequestedActive && !empty($channels)) {
                // Find first active channel
                foreach ($channels as $ch) {
                    if ($ch['active'] ?? false) {
                        $paymentMethod = $ch['code'];
                        break;
                    }
                }
            }
        }

        $url = $creds['sandbox']
            ? 'https://tripay.co.id/api-sandbox/transaction/create'
            : 'https://tripay.co.id/api/transaction/create';

        // Calculate signature: merchantCode + merchantRef + amount
        $signature = hash_hmac('sha256', $creds['merchant_code'] . $merchantOrderId . $paymentAmount, $creds['private_key']);

        $payload = [
            'method'         => $paymentMethod,
            'merchant_ref'   => $merchantOrderId,
            'amount'         => $paymentAmount,
            'customer_name'  => $customerName,
            'customer_email' => $email,
            'customer_phone' => $phoneNumber,
            'order_items'    => [
                [
                    'sku'      => 'SUB',
                    'name'     => substr($productDetails, 0, 50),
                    'price'    => $paymentAmount,
                    'quantity' => 1,
                ]
            ],
            'callback_url'   => $data['callbackUrl'] ?? url('/api/payment/tripay/callback'),
            'return_url'     => $data['returnUrl'] ?? url('/'),
            'expired_time'   => time() + 86400, // 24 hours
            'signature'      => $signature,
        ];

        Log::info('Tripay createInvoice request', [
            'url'     => $url,
            'payload' => array_merge($payload, ['signature' => '***']),
        ]);

        $response = Http::withHeaders([
            'Authorization' => 'Bearer ' . $creds['api_key'],
        ])->asJson()->post($url, $payload);

        if (!$response->successful()) {
            $body = $response->body();
            Log::error('Tripay createInvoice failed', [
                'status' => $response->status(),
                'body'   => $body,
            ]);
            $json = json_decode($body, true);
            $msg = $json['message'] ?? $body;
            throw new \RuntimeException("Tripay API error: " . $msg);
        }

        $resData = $response->json();

        Log::info('Tripay createInvoice response', ['response' => $resData]);

        if (!isset($resData['success']) || !$resData['success']) {
            throw new \RuntimeException("Tripay error: " . ($resData['message'] ?? 'Unknown error'));
        }

        $tx = $resData['data'];

        return [
            'url'        => $tx['checkout_url'] ?? '',
            'reference'  => $tx['reference'] ?? '',
            'raw_result' => $tx,
        ];
    }

    /**
     * Get transaction/invoice detail from Tripay API.
     */
    public function getInvoiceDetail(string $reference, array $settings = []): array
    {
        $creds = $this->getCredentials($settings);
        if (empty($creds['api_key'])) {
            throw new \RuntimeException('Tripay API Key belum dikonfigurasi.');
        }

        $url = $creds['sandbox']
            ? 'https://tripay.co.id/api-sandbox/transaction/detail'
            : 'https://tripay.co.id/api/transaction/detail';

        $response = Http::withHeaders([
            'Authorization' => 'Bearer ' . $creds['api_key'],
        ])->get($url, [
            'reference' => $reference
        ]);

        if (!$response->successful()) {
            $body = $response->body();
            Log::error('Tripay getInvoiceDetail failed', [
                'status' => $response->status(),
                'body'   => $body,
            ]);
            $json = json_decode($body, true);
            $msg = $json['message'] ?? $body;
            throw new \RuntimeException("Tripay API error: " . $msg);
        }

        $resData = $response->json();
        if (!isset($resData['success']) || !$resData['success']) {
            throw new \RuntimeException("Tripay error: " . ($resData['message'] ?? 'Unknown error'));
        }

        return $resData['data'] ?? [];
    }

    /**
     * Get active payment channels from Tripay API.
     */
    public function getPaymentChannels(array $settings = []): array
    {
        $creds = $this->getCredentials($settings);
        if (empty($creds['api_key'])) {
            return [];
        }

        $url = $creds['sandbox']
            ? 'https://tripay.co.id/api-sandbox/merchant/payment-channel'
            : 'https://tripay.co.id/api/merchant/payment-channel';

        try {
            $response = \Illuminate\Support\Facades\Http::withHeaders([
                'Authorization' => 'Bearer ' . $creds['api_key'],
            ])->get($url);

            if ($response->successful()) {
                $res = $response->json();
                if (isset($res['success']) && $res['success']) {
                    return $res['data'] ?? [];
                }
            }
        } catch (\Exception $e) {
            \Log::error('Tripay getPaymentChannels failed: ' . $e->getMessage());
        }

        return [];
    }

    /**
     * Get first active fallback method.
     */
    public function getFallbackMethod(array $settings = []): string
    {
        $channels = $this->getPaymentChannels($settings);
        foreach ($channels as $ch) {
            if ($ch['active'] ?? false) {
                return $ch['code'];
            }
        }
        return 'QRIS';
    }
}
