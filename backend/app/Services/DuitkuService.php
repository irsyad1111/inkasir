<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class DuitkuService
{
    /**
     * Get API credentials from input settings or fallback to config.
     */
    public function getCredentials(array $settings = []): array
    {
        $merchantCode = trim(
            $settings['payment_duitku_merchant_code'] ??
            $settings['duitku_merchant_code'] ??
            config('duitku.merchant_code') ?? ''
        );
        $apiKey = trim(
            $settings['payment_duitku_api_key'] ??
            $settings['duitku_api_key'] ??
            config('duitku.api_key') ?? ''
        );
        // Default to sandbox mode if not explicitly configured
        $sandboxVal = $settings['payment_duitku_sandbox'] ?? $settings['duitku_sandbox'] ?? null;
        if ($sandboxVal !== null) {
            $sandbox = ($sandboxVal === '1' || $sandboxVal === 1 || $sandboxVal === true || $sandboxVal === 'true');
        } else {
            $sandbox = config('duitku.mode') === 'sandbox';
        }

        return [
            'merchant_code' => $merchantCode,
            'api_key'       => $apiKey,
            'sandbox'       => $sandbox,
        ];
    }

    /**
     * Create a Duitku v2/inquiry invoice and return checkout url / reference details.
     * Docs: https://docs.duitku.com/api/id/#permintaan-transaksi
     * Signature: HMAC_SHA256(merchantCode + merchantOrderId + paymentAmount, apiKey)
     */
    public function createInvoice(array $data, array $settings = []): array
    {
        $creds = $this->getCredentials($settings);

        if (empty($creds['merchant_code']) || empty($creds['api_key'])) {
            if (config('app.debug')) {
                $mockUrl = url('/api/payment/simulate') . '?ref=' . urlencode($data['merchantOrderId']) . '&amount=' . urlencode($data['paymentAmount']) . '&name=' . urlencode($data['customerVaName'] ?? 'Customer POS');
                return [
                    'url'        => $mockUrl,
                    'reference'  => 'MOCK-' . $data['merchantOrderId'],
                    'raw_result' => [
                        'message'  => 'Simulated Checkout URL due to missing credentials',
                        'qrString' => '00020101021138590014ID.CO.QRIS.WWW0215ID10200277322970303UME51440014ID.CO.QRIS.WWW0215ID10200277322970303UME5204581253033605405100005802ID5915Toko InKasir POS6009KOTA DEPOK61051645063048596'
                    ],
                ];
            }
            throw new \RuntimeException('Duitku Merchant Code atau API Key belum dikonfigurasi.');
        }

        $merchantOrderId = $data['merchantOrderId'];
        $paymentAmount   = (int) $data['paymentAmount'];
        $productDetails  = $data['productDetails'] ?? 'Payment';
        $email           = $data['email'] ?? 'customer@pos.local';
        $phoneNumber     = $data['phoneNumber'] ?? '08123456789';
        $paymentMethod   = $data['paymentMethod'] ?? '';
        if (empty($paymentMethod)) {
            $paymentMethod = 'NQ'; // Default to QRIS (Duitku) to prevent 400 paymentmethod is mandatory
        }
        $callbackUrl     = $data['callbackUrl'];
        $returnUrl       = $data['returnUrl'];
        $expiryPeriod    = $data['expiryPeriod'] ?? 1440; // Default 24 hours
        $customerVaName  = $data['customerVaName'] ?? 'Customer POS';

        // Correct Duitku v2 signature: HMAC_SHA256(merchantCode + merchantOrderId + paymentAmount, apiKey)
        $stringToSign = $creds['merchant_code'] . $merchantOrderId . $paymentAmount;
        $signature    = hash_hmac('sha256', $stringToSign, $creds['api_key']);

        $payload = [
            'merchantCode'    => $creds['merchant_code'],
            'paymentAmount'   => $paymentAmount,
            'paymentMethod'   => $paymentMethod,
            'merchantOrderId' => $merchantOrderId,
            'productDetails'  => $productDetails,
            'email'           => $email,
            'phoneNumber'     => $phoneNumber,
            'additionalParam' => $data['additionalParam'] ?? '',
            'merchantUserInfo'=> $data['merchantUserInfo'] ?? '',
            'customerVaName'  => $customerVaName,
            'callbackUrl'     => $callbackUrl,
            'returnUrl'       => $returnUrl,
            'expiryPeriod'    => $expiryPeriod,
            'signature'       => $signature,
        ];

        $payload['itemDetails'] = $data['itemDetails'] ?? [
            [
                'name'     => $productDetails,
                'price'    => $paymentAmount,
                'quantity' => 1,
            ]
        ];

        $payload['customerDetail'] = $data['customerDetail'] ?? [
            'firstName'   => $customerVaName,
            'lastName'    => '',
            'email'       => $email,
            'phone'       => $phoneNumber,
            'address'     => 'Jl. Raya POS No. 1',
            'city'        => 'Jakarta',
            'postalCode'  => '11530',
            'countryCode' => 'ID',
        ];

        // Correct Duitku v2/inquiry endpoint (from docs.duitku.com)
        $url = $creds['sandbox']
            ? 'https://sandbox.duitku.com/webapi/api/merchant/v2/inquiry'
            : 'https://passport.duitku.com/webapi/api/merchant/v2/inquiry';

        return $this->sendInquiryRequest($url, $payload);
    }

    /**
     * Send inquiry request helper.
     */
    protected function sendInquiryRequest(string $url, array $payload): array
    {
        Log::info('Duitku createInvoice request', [
            'url'     => $url,
            'payload' => array_merge($payload, ['signature' => '***']),
        ]);

        $response = Http::asJson()->post($url, $payload);

        if (!$response->successful()) {
            $body = $response->body();
            Log::error('Duitku createInvoice failed', [
                'status' => $response->status(),
                'body'   => $body,
            ]);

            if (config('app.debug')) {
                $mockUrl = url('/api/payment/simulate') . '?ref=' . urlencode($payload['merchantOrderId']) . '&amount=' . urlencode($payload['paymentAmount']) . '&name=' . urlencode($payload['customerVaName'] ?? 'Customer POS');
                return [
                    'url'        => $mockUrl,
                    'reference'  => 'MOCK-' . $payload['merchantOrderId'],
                    'raw_result' => [
                        'message'  => 'Simulated Checkout URL due to API HTTP error',
                        'qrString' => '00020101021138590014ID.CO.QRIS.WWW0215ID10200277322970303UME51440014ID.CO.QRIS.WWW0215ID10200277322970303UME5204581253033605405100005802ID5915Toko InKasir POS6009KOTA DEPOK61051645063048596'
                    ],
                ];
            }

            $json = json_decode($body, true);
            $msg = $json['Message'] ?? $body;

            if (str_contains($msg, 'The remote server returned an error: (400) Bad Request.')) {
                $msg = 'Channel/Metode pembayaran terpilih sedang tidak tersedia atau dalam pemeliharaan di server Duitku. Silakan gunakan channel/metode pembayaran lainnya.';
            } else if (str_contains($msg, 'Payment channel not available')) {
                $msg = 'Metode pembayaran terpilih tidak tersedia untuk akun merchant Anda.';
            } else {
                $msg = "Duitku API error (HTTP {$response->status()}): {$msg}";
            }

            throw new \RuntimeException($msg);
        }

        $resData = $response->json();

        Log::info('Duitku createInvoice response', ['response' => $resData]);

        if (!isset($resData['statusCode']) || $resData['statusCode'] !== '00') {
            $msg = $resData['statusMessage'] ?? 'Unknown error';

            if (config('app.debug')) {
                $mockUrl = url('/api/payment/simulate') . '?ref=' . urlencode($payload['merchantOrderId']) . '&amount=' . urlencode($payload['paymentAmount']) . '&name=' . urlencode($payload['customerVaName'] ?? 'Customer POS');
                return [
                    'url'        => $mockUrl,
                    'reference'  => 'MOCK-' . $payload['merchantOrderId'],
                    'raw_result' => [
                        'message'  => 'Simulated Checkout URL due to Duitku error response: ' . $msg,
                        'qrString' => '00020101021138590014ID.CO.QRIS.WWW0215ID10200277322970303UME51440014ID.CO.QRIS.WWW0215ID10200277322970303UME5204581253033605405100005802ID5915Toko InKasir POS6009KOTA DEPOK61051645063048596'
                    ],
                ];
            }

            if (str_contains($msg, 'The remote server returned an error: (400) Bad Request.')) {
                $msg = 'Channel/Metode pembayaran terpilih sedang tidak tersedia atau dalam pemeliharaan di server Duitku. Silakan gunakan channel/metode pembayaran lainnya.';
            } else if (str_contains($msg, 'Payment channel not available')) {
                $msg = 'Metode pembayaran terpilih tidak tersedia untuk akun merchant Anda.';
            } else {
                $msg = "Duitku error: {$msg} (Code: " . ($resData['statusCode'] ?? 'N/A') . ")";
            }

            throw new \RuntimeException($msg);
        }

        return [
            'url'        => $resData['paymentUrl'] ?? '',
            'reference'  => $resData['reference'] ?? '',
            'raw_result' => $resData,
        ];
    }

    /**
     * Check transaction status directly from Duitku.
     * Docs: https://docs.duitku.com/api/id/#cek-transaksi
     * Signature: HMAC_SHA256(merchantCode + merchantOrderId + apiKey, apiKey)
     */
    public function getTransactionStatus(string $merchantOrderId, array $settings = []): array
    {
        $creds = $this->getCredentials($settings);

        if (empty($creds['merchant_code']) || empty($creds['api_key'])) {
            throw new \RuntimeException('Duitku Merchant Code atau API Key belum dikonfigurasi.');
        }

        // Duitku check-transaction signature: HMAC_SHA256(merchantCode + merchantOrderId + apiKey, apiKey)
        $stringToSign = $creds['merchant_code'] . $merchantOrderId . $creds['api_key'];
        $signature    = hash_hmac('sha256', $stringToSign, $creds['api_key']);

        $payload = [
            'merchantCode'    => $creds['merchant_code'],
            'merchantOrderId' => $merchantOrderId,
            'signature'       => $signature,
        ];

        $url = $creds['sandbox']
            ? 'https://sandbox.duitku.com/webapi/api/merchant/transactionStatus'
            : 'https://passport.duitku.com/webapi/api/merchant/transactionStatus';

        Log::info('Duitku getTransactionStatus request', [
            'url'     => $url,
            'payload' => array_merge($payload, ['signature' => '***']),
        ]);

        $response = Http::asJson()->post($url, $payload);

        if (!$response->successful()) {
            throw new \RuntimeException("Duitku Status API request failed (HTTP {$response->status()}): " . $response->body());
        }

        $resData = $response->json();

        Log::info('Duitku getTransactionStatus response', ['response' => $resData]);

        return $resData;
    }

    /**
     * Get payment methods available on Duitku.
     */
    public function getPaymentMethods(int $amount, array $settings = []): array
    {
        $creds = $this->getCredentials($settings);

        if (empty($creds['merchant_code']) || empty($creds['api_key'])) {
            throw new \RuntimeException('Duitku Merchant Code atau API Key belum dikonfigurasi.');
        }

        date_default_timezone_set('Asia/Jakarta');
        $datetime = date('Y-m-d H:i:s');

        // Signature: HMAC_SHA256(merchantCode + amount + datetime, apiKey)
        $stringToSign = $creds['merchant_code'] . $amount . $datetime;
        $signature    = hash_hmac('sha256', $stringToSign, $creds['api_key']);

        $payload = [
            'merchantcode' => $creds['merchant_code'],
            'amount'       => $amount,
            'datetime'     => $datetime,
            'signature'    => $signature,
        ];

        $url = $creds['sandbox']
            ? 'https://sandbox.duitku.com/webapi/api/merchant/paymentmethod/getpaymentmethod'
            : 'https://passport.duitku.com/webapi/api/merchant/paymentmethod/getpaymentmethod';

        Log::info('Duitku getPaymentMethods request', [
            'url'     => $url,
            'payload' => array_merge($payload, ['signature' => '***']),
        ]);

        try {
            $response = Http::withHeaders([
                'Content-Type' => 'application/json',
            ])->post($url, $payload);

            if ($response->successful()) {
                $resData = $response->json();
                if (isset($resData['paymentFee']) && is_array($resData['paymentFee'])) {
                    $channels = array_map(function($ch) {
                        return [
                            'code' => $ch['paymentMethod'] ?? '',
                            'name' => $ch['paymentName'] ?? '',
                            'fee'  => $ch['fee'] ?? 0,
                            'image' => $ch['paymentImage'] ?? '',
                        ];
                    }, $resData['paymentFee']);

                    // Filter out 'FT' (Alfamart / Retail Outlets) in sandbox mode
                    // because Duitku sandbox has a broken upstream integration for FT.
                    if ($creds['sandbox']) {
                        $channels = array_filter($channels, function($ch) {
                            return ($ch['code'] !== 'FT');
                        });
                        $channels = array_values($channels);
                    }

                    return [
                        'success' => true,
                        'data'    => $channels
                    ];
                }
            }
        } catch (\Exception $e) {
            Log::warning('Duitku getPaymentMethods error: ' . $e->getMessage());
        }

        // Fallback static payment methods if API fails or fails to return expected list
        $fallback = [
            ['code' => 'BC', 'name' => 'BCA Virtual Account', 'fee' => 0, 'image' => ''],
            ['code' => 'BR', 'name' => 'BRI Virtual Account', 'fee' => 0, 'image' => ''],
            ['code' => 'M2', 'name' => 'Mandiri Virtual Account', 'fee' => 0, 'image' => ''],
            ['code' => 'BT', 'name' => 'Permata Virtual Account', 'fee' => 0, 'image' => ''],
            ['code' => 'B1', 'name' => 'CIMB Niaga Virtual Account', 'fee' => 0, 'image' => ''],
            ['code' => 'NQ', 'name' => 'QRIS (Duitku)', 'fee' => 0, 'image' => ''],
            ['code' => 'IR', 'name' => 'Indomaret', 'fee' => 0, 'image' => ''],
        ];

        // Only append FT in production mode
        if (!$creds['sandbox']) {
            $fallback[] = ['code' => 'FT', 'name' => 'Retail Outlets (Alfamart / Pegadaian / POS)', 'fee' => 0, 'image' => ''];
        }

        return [
            'success' => true,
            'data'    => $fallback
        ];
    }

    /**
     * Validate signature received from Duitku webhook callback.
     * Docs: HMAC_SHA256(merchantCode + amount + merchantOrderId, apiKey)
     */
    public function validateCallbackSignature(array $data, string $merchantKey): bool
    {
        $merchantCode    = $data['merchantCode'] ?? '';
        $amount          = $data['amount'] ?? '';
        $merchantOrderId = $data['merchantOrderId'] ?? '';
        $receivedSig     = $data['signature'] ?? '';

        // Duitku callback signature: MD5(merchantCode + amount + merchantOrderId + merchantKey)
        $stringToSign = $merchantCode . $amount . $merchantOrderId . $merchantKey;
        $expectedSig  = md5($stringToSign);

        return hash_equals(strtolower($expectedSig), strtolower($receivedSig));
    }
}
