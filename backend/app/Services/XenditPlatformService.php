<?php

namespace App\Services;

use App\Models\Tenant;
use App\Models\SystemSetting;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class XenditPlatformService
{
    /**
     * Get active API key for Xendit.
     */
    private function getApiKey(): string
    {
        return SystemSetting::getVal('xendit_api_key') ?? env('XENDIT_API_KEY', 'xnd_development_dummy_key_123456');
    }

    /**
     * Get standard Headers for Xendit API request.
     */
    private function getHeaders(?string $subAccountId = null): array
    {
        $apiKey = $this->getApiKey();
        $base64Auth = base64_encode($apiKey . ':');

        $headers = [
            'Authorization' => 'Basic ' . $base64Auth,
            'Content-Type'  => 'application/json',
        ];

        if ($subAccountId) {
            $headers['for-sub-account'] = $subAccountId;
        }

        return $headers;
    }

    /**
     * Create OWNED sub-account for a tenant.
     * 
     * @param Tenant $tenant
     * @return array|null
     */
    public function createSubAccount(Tenant $tenant): ?array
    {
        try {
            $sandboxMode = SystemSetting::getVal('xendit_sandbox_mode', '1') === '1';
            $url = $sandboxMode ? 'https://api.xendit.co/v2/accounts' : 'https://api.xendit.co/v2/accounts';

            $payload = [
                'email' => $tenant->email ?? "merchant_{$tenant->id}@inkasir.com",
                'type'  => 'OWNED',
                'public_profile' => [
                    'business_name' => $tenant->name
                ],
                'business_profile' => [
                    'business_type' => 'INDIVIDUAL'
                ]
            ];

            Log::info("Xendit: Creating sub-account for Tenant ID: {$tenant->id}");

            $response = Http::withHeaders($this->getHeaders())
                ->post($url, $payload);

            if ($response->successful()) {
                $data = $response->json();
                Log::info("Xendit: Sub-account created successfully for Tenant ID: {$tenant->id}, AccID: " . ($data['id'] ?? 'N/A'));
                return $data;
            }

            Log::error("Xendit: Failed to create sub-account: " . $response->body());
            return null;
        } catch (\Exception $e) {
            Log::error("Xendit Exception (createSubAccount): " . $e->getMessage());
            return null;
        }
    }

    /**
     * Create QRIS Invoice with split payment fee rules.
     */
    public function createQrisInvoice(
        string $orderCode,
        float $amount,
        Tenant $tenant,
        string $email,
        string $phone,
        string $customerName
    ): ?array {
        try {
            $sandboxMode = SystemSetting::getVal('xendit_sandbox_mode', '1') === '1';
            $url = $sandboxMode ? 'https://api.xendit.co/v2/invoices' : 'https://api.xendit.co/v2/invoices';

            $subAccountId = $tenant->xendit_sub_account_id;
            if (!$subAccountId) {
                Log::error("Xendit: Tenant ID {$tenant->id} has no registered sub-account ID.");
                return null;
            }

            // Calculate Platform Fee (Split Payment)
            $platformFeePercent = (float) SystemSetting::getVal('xendit_platform_fee_percent', '2');
            $feeAmount = round(($amount * $platformFeePercent) / 100);

            $payload = [
                'external_id'     => $orderCode,
                'amount'          => (int) round($amount),
                'description'     => 'Pembayaran POS - Toko: ' . $tenant->name,
                'payer_email'     => filter_var($email, FILTER_VALIDATE_EMAIL) ? $email : 'customer@inkasir.com',
                'customer'        => [
                    'given_names'   => $customerName,
                    'mobile_number' => $phone ?: '08000000000'
                ],
                'payment_methods' => ['QRIS'],
                'fees'            => [
                    [
                        'type'  => 'InKasir Platform Fee',
                        'value' => (int) $feeAmount
                    ]
                ]
            ];

            Log::info("Xendit: Creating QRIS invoice for Tenant ID: {$tenant->id}, Order: {$orderCode}, Fee: {$feeAmount}");

            $response = Http::withHeaders($this->getHeaders($subAccountId))
                ->post($url, $payload);

            if ($response->successful()) {
                return $response->json();
            }

            Log::error("Xendit: Failed to create QRIS Invoice: " . $response->body());
            return null;
        } catch (\Exception $e) {
            Log::error("Xendit Exception (createQrisInvoice): " . $e->getMessage());
            return null;
        }
    }

    /**
     * Create Payout / Disbursement from Sub-Account to registered Bank Account.
     */
    public function createDisbursement(
        Tenant $tenant,
        string $externalId,
        float $amount,
        string $bankCode,
        string $accountName,
        string $accountNumber
    ): ?array {
        try {
            $sandboxMode = SystemSetting::getVal('xendit_sandbox_mode', '1') === '1';
            $url = $sandboxMode ? 'https://api.xendit.co/disbursements' : 'https://api.xendit.co/disbursements';

            $subAccountId = $tenant->xendit_sub_account_id;
            if (!$subAccountId) {
                Log::error("Xendit: Tenant ID {$tenant->id} has no registered sub-account ID for disbursement.");
                return null;
            }

            $payload = [
                'external_id'          => $externalId,
                'amount'               => (int) round($amount),
                'bank_code'            => strtoupper($bankCode),
                'account_holder_name'  => $accountName,
                'account_number'       => $accountNumber,
                'description'          => 'Penarikan Saldo QRIS POS InKasir'
            ];

            Log::info("Xendit: Creating disbursement from sub-account {$subAccountId} of Tenant ID: {$tenant->id}, Amount: {$amount}");

            $response = Http::withHeaders($this->getHeaders($subAccountId))
                ->post($url, $payload);

            if ($response->successful()) {
                return $response->json();
            }

            Log::error("Xendit: Failed to create disbursement: " . $response->body());
            return null;
        } catch (\Exception $e) {
            Log::error("Xendit Exception (createDisbursement): " . $e->getMessage());
            return null;
        }
    }

    /**
     * Get Xendit Invoice details by ID (used for status check).
     */
    public function getInvoiceDetail(string $invoiceId, string $subAccountId): ?array
    {
        try {
            $sandboxMode = SystemSetting::getVal('xendit_sandbox_mode', '1') === '1';
            $url = ($sandboxMode ? 'https://api.xendit.co/v2/invoices/' : 'https://api.xendit.co/v2/invoices/') . $invoiceId;

            Log::info("Xendit: Checking invoice {$invoiceId} for sub-account {$subAccountId}");

            $response = Http::withHeaders($this->getHeaders($subAccountId))
                ->get($url);

            if ($response->successful()) {
                return $response->json();
            }

            Log::error("Xendit: Failed to fetch invoice status: " . $response->body());
            return null;
        } catch (\Exception $e) {
            Log::error("Xendit Exception (getInvoiceDetail): " . $e->getMessage());
            return null;
        }
    }
}
