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
            $headers['for-user-id'] = $subAccountId;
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
        float $feeAmount,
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

    /**
     * Create Dynamic QR Code for a tenant sub-account.
     */
    public function createDynamicQr(string $orderCode, float $amount, Tenant $tenant): ?array
    {
        try {
            $url = 'https://api.xendit.co/qr_codes';

            $subAccountId = $tenant->xendit_sub_account_id;
            if (!$subAccountId) {
                Log::error("Xendit: Tenant ID {$tenant->id} has no registered sub-account ID.");
                return null;
            }

            $payload = [
                'reference_id' => $orderCode,
                'type'         => 'DYNAMIC',
                'currency'     => 'IDR',
                'amount'       => (int) round($amount),
            ];

            Log::info("Xendit: Creating Dynamic QR Code for Tenant ID: {$tenant->id}, Order: {$orderCode}, Amount: {$amount}");

            $headers = $this->getHeaders($subAccountId);
            $headers['api-version'] = '2022-07-31';

            $response = Http::withHeaders($headers)
                ->post($url, $payload);

            if ($response->successful()) {
                return $response->json();
            }

            Log::error("Xendit: Failed to create QR Code: " . $response->body());
            return null;
        } catch (\Exception $e) {
            Log::error("Xendit Exception (createDynamicQr): " . $e->getMessage());
            return null;
        }
    }

    /**
     * Transfer funds from sub-account to master account (e.g. platform fees).
     */
    public function transferFee(string $reference, float $amount, string $subAccountId): ?array
    {
        try {
            $masterAccountId = SystemSetting::getVal('xendit_master_account_id');
            if (empty($masterAccountId)) {
                Log::error("Xendit: Master Account ID (xendit_master_account_id) is not configured in system settings.");
                return null;
            }

            $url = 'https://api.xendit.co/transfers';
            $payload = [
                'reference'            => $reference,
                'amount'               => (int) round($amount),
                'source_user_id'       => $subAccountId,
                'destination_user_id'  => $masterAccountId,
            ];

            Log::info("Xendit: Transferring platform fee {$amount} from sub-account {$subAccountId} to master account {$masterAccountId} for ref {$reference}");

            $response = Http::withHeaders($this->getHeaders())
                ->post($url, $payload);

            if ($response->successful()) {
                return $response->json();
            }

            Log::error("Xendit: Failed to transfer fee: " . $response->body());
            return null;
        } catch (\Exception $e) {
            Log::error("Xendit Exception (transferFee): " . $e->getMessage());
            return null;
        }
    }

    /**
     * Get Xendit QR Code details by ID (used for status check).
     */
    public function getQrCodeDetail(string $qrId, string $subAccountId): ?array
    {
        try {
            $url = 'https://api.xendit.co/qr_codes/' . $qrId;

            Log::info("Xendit: Checking QR Code {$qrId} for sub-account {$subAccountId}");

            $headers = $this->getHeaders($subAccountId);
            $headers['api-version'] = '2022-07-31';

            $response = Http::withHeaders($headers)
                ->get($url);

            if ($response->successful()) {
                return $response->json();
            }

            Log::error("Xendit: Failed to fetch QR Code status: " . $response->body());
            return null;
        } catch (\Exception $e) {
            Log::error("Xendit Exception (getQrCodeDetail): " . $e->getMessage());
            return null;
        }
    }

    /**
     * Get Xendit QR Code payments by QR ID.
     */
    public function getQrCodePayments(string $qrId, string $subAccountId): ?array
    {
        try {
            $url = 'https://api.xendit.co/qr_codes/' . $qrId . '/payments';

            Log::info("Xendit: Fetching payments for QR Code {$qrId} and sub-account {$subAccountId}");

            $headers = $this->getHeaders($subAccountId);
            $headers['api-version'] = '2022-07-31';

            $response = Http::withHeaders($headers)
                ->get($url);

            if ($response->successful()) {
                return $response->json();
            }

            Log::error("Xendit: Failed to fetch QR Code payments: " . $response->body());
            return null;
        } catch (\Exception $e) {
            Log::error("Xendit Exception (getQrCodePayments): " . $e->getMessage());
            return null;
        }
    }

    /**
     * Get balance for a sub-account (or master if no sub-account ID is passed).
     * 
     * @param string|null $subAccountId
     * @param string $accountType CASH or HOLDING
     * @return float|null
     */
    public function getBalance(?string $subAccountId = null, string $accountType = 'CASH'): ?float
    {
        try {
            $url = 'https://api.xendit.co/balance';
            $url .= '?account_type=' . urlencode($accountType);

            Log::info("Xendit: Fetching {$accountType} balance for sub-account: " . ($subAccountId ?? 'Master'));

            $response = Http::withHeaders($this->getHeaders($subAccountId))
                ->get($url);

            if ($response->successful()) {
                $data = $response->json();
                return (float) ($data['balance'] ?? 0);
            }

            Log::error("Xendit: Failed to fetch balance: " . $response->body());
            return null;
        } catch (\Exception $e) {
            Log::error("Xendit Exception (getBalance): " . $e->getMessage());
            return null;
        }
    }

    /**
     * Get transaction history for a sub-account.
     * 
     * @param string|null $subAccountId
     * @param array $filters
     * @return array|null
     */
    public function getTransactions(?string $subAccountId = null, array $filters = []): ?array
    {
        try {
            $url = 'https://api.xendit.co/transactions';

            $queryParams = http_build_query($filters);
            if (!empty($queryParams)) {
                $url .= '?' . $queryParams;
            }

            Log::info("Xendit: Fetching transactions for sub-account: " . ($subAccountId ?? 'Master'));

            $response = Http::withHeaders($this->getHeaders($subAccountId))
                ->get($url);

            if ($response->successful()) {
                return $response->json();
            }

            Log::error("Xendit: Failed to fetch transactions: " . $response->body());
            return null;
        } catch (\Exception $e) {
            Log::error("Xendit Exception (getTransactions): " . $e->getMessage());
            return null;
        }
    }
}
