<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use App\Models\SystemSetting;

class BankValidationService
{
    /**
     * Validate bank account number and name against bank records.
     *
     * @param string $bankCode Short or full bank name/code (e.g. BCA, bank_bca)
     * @param string $accountNumber Account number
     * @param string $accountName Expected account holder name
     * @return array
     */
    public function validate(string $bankCode, string $accountNumber, string $accountName): array
    {
        $apiKey = env('API_CO_ID_KEY') ?: SystemSetting::getVal('api_co_id_key');
        if (empty($apiKey)) {
            Log::warning("BankValidation: API Key 'API_CO_ID_KEY' is not configured. Bypassing validation.");
            return [
                'success' => true,
                'message' => 'Layanan validasi bank belum dikonfigurasi.'
            ];
        }

        try {
            $cleanBankCode = $this->sanitizeBankCode($bankCode);

            Log::info("BankValidation: Requesting validation for Bank: {$cleanBankCode}, Acc: {$accountNumber}, Name: {$accountName}");

            $response = Http::withHeaders([
                'x-api-co-id' => $apiKey,
                'Accept' => 'application/json',
            ])->timeout(15)->get('https://use.api.co.id/validation/bank', [
                'bank_code' => $cleanBankCode,
                'account_number' => $accountNumber,
                'account_name' => $accountName
            ]);

            if ($response->failed()) {
                Log::error("BankValidation: API error: " . $response->body());
                return [
                    'success' => false,
                    'message' => 'Gagal memverifikasi rekening ke server perbankan. Silakan coba beberapa saat lagi.'
                ];
            }

            $resData = $response->json();
            $data = $resData['data'] ?? [];
            $isValid = $data['is_valid'] ?? false;

            if (!$isValid) {
                return [
                    'success' => false,
                    'message' => 'Nomor rekening atau nama pemilik rekening tidak cocok dengan data bank.'
                ];
            }

            return [
                'success' => true,
                'score' => $data['score'] ?? 10.0,
                'name' => $data['name'] ?? $accountName,
                'message' => 'Nomor rekening valid.'
            ];

        } catch (\Exception $e) {
            Log::error("BankValidation Exception: " . $e->getMessage());
            return [
                'success' => false,
                'message' => 'Terjadi kesalahan sistem saat melakukan validasi rekening.'
            ];
        }
    }

    /**
     * Map common bank names to short formats accepted by api.co.id.
     */
    private function sanitizeBankCode(string $bankCode): string
    {
        $code = strtolower(trim($bankCode));
        
        // Remove common word elements
        $code = str_replace(['bank ', 'bank_'], '', $code);

        $mappings = [
            'central asia' => 'bca',
            'rakyat indonesia' => 'bri',
            'negara indonesia' => 'bni',
            'syariah indonesia' => 'bsi',
            'bsm' => 'bsi',
            'mandiri' => 'mandiri',
            'permata' => 'permata',
            'danamon' => 'danamon',
            'cimb' => 'cimb',
            'niaga' => 'cimb',
            'tabungan pensiunan' => 'btpn',
            'btpn' => 'btpn',
            'seabank' => 'seabank',
            'raya' => 'raya',
            'jago' => 'jago',
            'aladin' => 'aladin',
            'megasyariah' => 'megasyariah',
            'muamalat' => 'muamalat',
            'dki' => 'dki',
            'bjb' => 'bjb',
        ];

        foreach ($mappings as $key => $mapped) {
            if (str_contains($code, $key)) {
                return $mapped;
            }
        }

        return $code;
    }

    /**
     * Get the list of all available banks supported by the validation API.
     */
    public function getAvailableBanks(): array
    {
        $cacheKey = 'bank_validation_available_banks';
        $cached = \Illuminate\Support\Facades\Cache::get($cacheKey);
        if ($cached) {
            return $cached;
        }

        $apiKey = env('API_CO_ID_KEY') ?: SystemSetting::getVal('api_co_id_key');
        if (empty($apiKey)) {
            return $this->getDefaultBanks();
        }

        try {
            $response = Http::withHeaders([
                'x-api-co-id' => $apiKey,
                'Accept' => 'application/json',
            ])->timeout(10)->get('https://use.api.co.id/validation/bank/available');

            if ($response->successful()) {
                $resData = $response->json();
                $banks = $resData['data']['banks'] ?? [];
                if (!empty($banks)) {
                    // Cache the results for 24 hours
                    \Illuminate\Support\Facades\Cache::put($cacheKey, $banks, 86400);
                    return $banks;
                }
            }
        } catch (\Exception $e) {
            Log::error("BankValidation getAvailableBanks error: " . $e->getMessage());
        }

        return $this->getDefaultBanks();
    }

    /**
     * Fallback default major Indonesian banks if API fails or API key is not yet set.
     */
    private function getDefaultBanks(): array
    {
        return [
            ['bank_name' => 'BCA (BANK CENTRAL ASIA)', 'bank_code' => 'bank_bca'],
            ['bank_name' => 'MANDIRI (BANK MANDIRI)', 'bank_code' => 'bank_mandiri'],
            ['bank_name' => 'BRI (BANK RAKYAT INDONESIA)', 'bank_code' => 'bank_bri'],
            ['bank_name' => 'BNI (BANK NEGARA INDONESIA)', 'bank_code' => 'bank_bni'],
            ['bank_name' => 'BSI (BANK SYARIAH INDONESIA)', 'bank_code' => 'bank_bsm'],
            ['bank_name' => 'SEABANK', 'bank_code' => 'bank_kesejahteraan_ekonomi'],
            ['bank_name' => 'DANAMON', 'bank_code' => 'bank_danamon'],
            ['bank_name' => 'CIMB NIAGA', 'bank_code' => 'bank_cimb'],
            ['bank_name' => 'PERMATA', 'bank_code' => 'bank_permata'],
            ['bank_name' => 'JAGO', 'bank_code' => 'bank_jago'],
            ['bank_name' => 'ALADIN', 'bank_code' => 'bank_aladin'],
            ['bank_name' => 'BTPN / JENIUS', 'bank_code' => 'bank_btpn'],
            ['bank_name' => 'BANK RAYA', 'bank_code' => 'bank_raya'],
            ['bank_name' => 'NEO COMMERCE', 'bank_code' => 'bank_neo_commerce'],
        ];
    }
}
