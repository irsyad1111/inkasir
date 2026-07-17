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
}
