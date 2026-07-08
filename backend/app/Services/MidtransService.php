<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class MidtransService
{
    /**
     * Get API credentials from input settings or fallback to database settings.
     */
    public function getCredentials(array $settings = []): array
    {
        $merchantId = trim(
            $settings['midtrans_merchant_id'] ??
            \App\Models\SystemSetting::getVal('midtrans_merchant_id') ?? ''
        );
        $clientKey = trim(
            $settings['midtrans_client_key'] ??
            \App\Models\SystemSetting::getVal('midtrans_client_key') ?? ''
        );
        $serverKey = trim(
            $settings['midtrans_server_key'] ??
            \App\Models\SystemSetting::getVal('midtrans_server_key') ?? ''
        );
        
        $sandboxVal = $settings['midtrans_sandbox'] ?? \App\Models\SystemSetting::getVal('midtrans_sandbox') ?? '1';
        $sandbox = ($sandboxVal === '1' || $sandboxVal === 1 || $sandboxVal === true || $sandboxVal === 'true');

        return [
            'merchant_id' => $merchantId,
            'client_key'  => $clientKey,
            'server_key'  => $serverKey,
            'sandbox'     => $sandbox,
        ];
    }

    /**
     * Create a Midtrans Snap transaction and return target redirect URL.
     */
    public function createInvoice(array $data, array $settings = []): array
    {
        $creds = $this->getCredentials($settings);

        if (empty($creds['server_key'])) {
            throw new \RuntimeException('Midtrans Server Key belum dikonfigurasi.');
        }

        $merchantOrderId = $data['merchantOrderId'];
        $paymentAmount   = (int) $data['paymentAmount'];
        $productDetails  = $data['productDetails'] ?? 'Payment';
        $email           = $data['email'] ?? 'customer@pos.local';
        $phoneNumber     = $data['phoneNumber'] ?? '08123456789';
        $customerName    = $data['customerName'] ?? 'Customer POS';

        $url = $creds['sandbox']
            ? 'https://app.sandbox.midtrans.com/snap/v1/transactions'
            : 'https://app.midtrans.com/snap/v1/transactions';

        // Limit product name to 50 characters to comply with Midtrans limits
        $itemName = strlen($productDetails) > 50 ? substr($productDetails, 0, 47) . '...' : $productDetails;

        $payload = [
            'transaction_details' => [
                'order_id'     => $merchantOrderId,
                'gross_amount' => $paymentAmount,
            ],
            'customer_details' => [
                'first_name' => $customerName,
                'email'      => $email,
                'phone'      => $phoneNumber,
            ],
            'item_details' => [
                [
                    'id'       => '1',
                    'price'    => $paymentAmount,
                    'quantity' => 1,
                    'name'     => $itemName,
                ]
            ],
            'callbacks' => [
                'finish' => 'https://inkasir.com/payment/success',
            ],
        ];

        Log::info('Midtrans createInvoice request', [
            'url'     => $url,
            'payload' => $payload,
        ]);

        $authHeader = 'Basic ' . base64_encode($creds['server_key'] . ':');

        $response = Http::withHeaders([
            'Content-Type'  => 'application/json',
            'Accept'        => 'application/json',
            'Authorization' => $authHeader,
        ])->post($url, $payload);

        if (!$response->successful()) {
            $body = $response->body();
            Log::error('Midtrans createInvoice failed', [
                'status' => $response->status(),
                'body'   => $body,
            ]);
            
            $json = json_decode($body, true);
            $msg = isset($json['error_messages']) ? implode(', ', $json['error_messages']) : $body;
            throw new \RuntimeException("Midtrans API error: " . $msg);
        }

        $resData = $response->json();

        Log::info('Midtrans createInvoice response', ['response' => $resData]);

        return [
            'url'        => $resData['redirect_url'] ?? '',
            'token'      => $resData['token'] ?? '',
            'raw_result' => $resData,
        ];
    }
}
