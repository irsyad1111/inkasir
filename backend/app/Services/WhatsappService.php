<?php

namespace App\Services;

use App\Models\SystemSetting;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class WhatsappService
{
    private ?string $lastError = null;

    /**
     * Get the last gateway response error message.
     */
    public function getLastError(): ?string
    {
        return $this->lastError;
    }

    /**
     * Send a WhatsApp message (text or image) using the configured gateway.
     *
     * @param string $to Recipient phone number (e.g. 6281234567890)
     * @param string $message The message text or caption (if image)
     * @param string $type The message type: 'text' or 'image'
     * @param string|null $mediaUrl The URL of the image (required if type is 'image')
     * @param string|null $sessionId The session ID for InWhatsApp (e.g., 'tenant_1' or 'superadmin')
     * @param int $delay The delay in seconds (for InWhatsApp queueing)
     * @return bool
     */
    public function sendMessage(
        string $to,
        string $message,
        string $type = 'text',
        ?string $mediaUrl = null,
        ?string $sessionId = null,
        int $delay = 5
    ): bool {
        $this->lastError = null;

        // Sanitize phone number (remove non-digits, ensure starts with country code e.g. 62)
        $to = preg_replace('/\D/', '', $to);
        if (str_starts_with($to, '0')) {
            $to = '62' . substr($to, 1);
        } elseif (!str_starts_with($to, '62') && !empty($to)) {
            // Default to Indonesia prefix if country code is missing and it's local format
            if (strlen($to) >= 9 && strlen($to) <= 13) {
                $to = '62' . $to;
            }
        }

        if (empty($to)) {
            $this->lastError = 'Nomor telepon tujuan kosong setelah sanitasi.';
            Log::warning('WhatsappService: Recipient phone number is empty after sanitization.');
            return false;
        }

        $gateway = SystemSetting::getVal('whatsapp_gateway', 'inwhatsapp');

        // Tenant-level messages (identified by sessionId prefix 'tenant_') must always use InWhatsApp gateway
        if ($sessionId && str_starts_with($sessionId, 'tenant_')) {
            $gateway = 'inwhatsapp';
            
            $tenantId = (int) str_replace('tenant_', '', $sessionId);
            $subscription = \App\Models\TenantSubscription::where('tenant_id', $tenantId)->where('status', 'active')->first();
            $plan = $subscription ? $subscription->plan : null;
            
            if ($plan) {
                if ($plan->max_wa_daily_limit > 0) {
                    $cacheKey = "tenant_{$tenantId}_wa_count_" . now()->format('Ymd');
                    $waCount = (int) \Illuminate\Support\Facades\Cache::get($cacheKey, 0);
                    if ($waCount >= $plan->max_wa_daily_limit) {
                        $this->lastError = "Batas kirim WhatsApp harian Anda ({$plan->max_wa_daily_limit} pesan) telah tercapai.";
                        Log::warning("Tenant {$tenantId} hit daily WhatsApp limit.");
                        return false;
                    }
                    \Illuminate\Support\Facades\Cache::put($cacheKey, $waCount + 1, now()->endOfDay());
                }
                
                if ($plan->has_wa_watermark) {
                    $message .= "\n\n---\nDikirim via InKasir POS Pintar\nPromo & Daftar Gratis: pos.inkasir.com";
                }
            }
        }

        if ($gateway === 'meta') {
            return $this->sendViaMeta($to, $message, $type, $mediaUrl);
        }

        return $this->sendViaInWhatsapp($to, $message, $type, $mediaUrl, $sessionId, $delay);
    }

    /**
     * Send message via InWhatsApp (non-official gateway).
     */
    private function sendViaInWhatsapp(
        string $to,
        string $message,
        string $type,
        ?string $mediaUrl,
        ?string $sessionId,
        int $delay
    ): bool {
        $url = SystemSetting::getVal('inwhatsapp_url') ?? env('INWHATSAPP_URL', 'http://localhost:5001');
        $apiKey = SystemSetting::getVal('inwhatsapp_api_key') ?? env('INWHATSAPP_API_KEY', 'inwhatsapp_secret');

        if (empty($url)) {
            $this->lastError = 'URL server InWhatsApp belum dikonfigurasi.';
            Log::warning('WhatsappService (InWhatsApp): Service URL is not configured.');
            return false;
        }

        $payload = [
            'number' => $to,
            'message' => $message,
            'delay' => $delay,
            'sessionId' => $sessionId ?? 'superadmin',
        ];

        if ($type === 'image' && !empty($mediaUrl)) {
            $payload['url'] = $mediaUrl;
        }

        try {
            $response = Http::withHeaders([
                'Authorization' => $apiKey,
            ])->post(rtrim($url, '/') . '/api/send', $payload);

            if ($response->successful()) {
                return true;
            }

            $resBody = $response->body();
            Log::error('WhatsappService (InWhatsApp) failed: ' . $resBody);
            $this->lastError = 'Server InWhatsApp merespon error: ' . $resBody;
            return false;
        } catch (\Exception $e) {
            $this->lastError = 'InWhatsApp connection exception: ' . $e->getMessage();
            Log::error('WhatsappService (InWhatsApp) exception: ' . $e->getMessage());
            return false;
        }
    }

    /**
     * Send message via Meta Cloud API (official gateway).
     */
    private function sendViaMeta(
        string $to,
        string $message,
        string $type,
        ?string $mediaUrl
    ): bool {
        $token = SystemSetting::getVal('meta_whatsapp_token') ?? env('META_WHATSAPP_TOKEN', '');
        $phoneNumberId = SystemSetting::getVal('meta_whatsapp_phone_number_id') ?? env('META_WHATSAPP_PHONE_NUMBER_ID', '');

        if (empty($token) || empty($phoneNumberId)) {
            $this->lastError = 'Kredensial Meta WhatsApp belum lengkap (Access Token atau Phone Number ID kosong).';
            Log::warning('WhatsappService (Meta): Credentials are not fully configured (token or phone number ID is missing).');
            return false;
        }

        $url = "https://graph.facebook.com/v20.0/{$phoneNumberId}/messages";

        if ($type === 'image' && !empty($mediaUrl)) {
            $payload = [
                'messaging_product' => 'whatsapp',
                'recipient_type' => 'individual',
                'to' => $to,
                'type' => 'image',
                'image' => [
                    'link' => $mediaUrl,
                    'caption' => $message,
                ],
            ];
        } elseif ($type === 'template') {
            $payload = [
                'messaging_product' => 'whatsapp',
                'recipient_type' => 'individual',
                'to' => $to,
                'type' => 'template',
                'template' => [
                    'name' => $message, // Nama template
                    'language' => [
                        'code' => $mediaUrl ?: 'en_US' // Kode bahasa
                    ]
                ]
            ];
        } else {
            $payload = [
                'messaging_product' => 'whatsapp',
                'recipient_type' => 'individual',
                'to' => $to,
                'type' => 'text',
                'text' => [
                    'preview_url' => false,
                    'body' => $message,
                ],
            ];
        }

        try {
            $response = Http::withToken($token)
                ->post($url, $payload);

            if ($response->successful()) {
                return true;
            }

            $resBody = $response->body();
            Log::error('WhatsappService (Meta) failed: ' . $resBody);
            
            $resData = $response->json();
            if (isset($resData['error']['code']) && $resData['error']['code'] == 131030) {
                $this->lastError = 'Nomor HP tujuan belum terdaftar di whitelist Sandbox Meta Anda. Silakan buka Meta for Developers -> API Setup -> bagian "To" -> pilih "Manage phone number list" dan tambahkan nomor ini agar bisa menerima pesan uji coba dari akun sandbox.';
            } else {
                $this->lastError = $resData['error']['message'] ?? 'Meta API error: ' . $resBody;
            }
            return false;
        } catch (\Exception $e) {
            $this->lastError = 'Meta API exception: ' . $e->getMessage();
            Log::error('WhatsappService (Meta) exception: ' . $e->getMessage());
            return false;
        }
    }

    /**
     * Send a template message via Meta Cloud API with body and/or button parameters.
     *
     * @param string $to Recipient phone number (e.g. 6281234567890)
     * @param string $templateName Name of the template registered in Meta (e.g., 'otp')
     * @param string $languageCode Code of language (e.g., 'id')
     * @param array $bodyParams Ordered array of parameters for the body (e.g., [$otp_code])
     * @param array $buttonParams Ordered array of parameters for the button (e.g., [$otp_code] for copy button)
     * @param array $headerParams Ordered array of parameters for the header (e.g., ['Title'])
     * @return bool
     */
    public function sendMetaTemplate(
        string $to,
        string $templateName,
        string $languageCode = 'id',
        array $bodyParams = [],
        array $buttonParams = [],
        array $headerParams = []
    ): bool {
        $this->lastError = null;

        // Sanitize phone number
        $to = preg_replace('/\D/', '', $to);
        if (str_starts_with($to, '0')) {
            $to = '62' . substr($to, 1);
        } elseif (!str_starts_with($to, '62') && !empty($to)) {
            if (strlen($to) >= 9 && strlen($to) <= 13) {
                $to = '62' . $to;
            }
        }

        if (empty($to)) {
            $this->lastError = 'Nomor telepon tujuan kosong setelah sanitasi.';
            Log::warning('WhatsappService: Meta Template recipient phone number is empty.');
            return false;
        }

        $token = SystemSetting::getVal('meta_whatsapp_token') ?? env('META_WHATSAPP_TOKEN', '');
        $phoneNumberId = SystemSetting::getVal('meta_whatsapp_phone_number_id') ?? env('META_WHATSAPP_PHONE_NUMBER_ID', '');

        if (empty($token) || empty($phoneNumberId)) {
            $this->lastError = 'Kredensial Meta WhatsApp belum lengkap (Access Token atau Phone Number ID kosong).';
            Log::warning('WhatsappService (Meta Template): Credentials are not fully configured.');
            return false;
        }

        $url = "https://graph.facebook.com/v20.0/{$phoneNumberId}/messages";

        $attempt = 1;
        $currentHeaderParams = $headerParams;
        $currentButtonParams = $buttonParams;

        while ($attempt <= 4) {
            $components = [];

            if (!empty($currentHeaderParams)) {
                $params = [];
                foreach ($currentHeaderParams as $val) {
                    $params[] = [
                        'type' => 'text',
                        'text' => (string) $val
                    ];
                }
                $components[] = [
                    'type' => 'header',
                    'parameters' => $params
                ];
            }

            if (!empty($bodyParams)) {
                $params = [];
                foreach ($bodyParams as $val) {
                    $params[] = [
                        'type' => 'text',
                        'text' => (string) $val
                    ];
                }
                $components[] = [
                    'type' => 'body',
                    'parameters' => $params
                ];
            }

            if (!empty($currentButtonParams)) {
                $params = [];
                foreach ($currentButtonParams as $val) {
                    $params[] = [
                        'type' => 'text',
                        'text' => (string) $val
                    ];
                }
                $components[] = [
                    'type' => 'button',
                    'sub_type' => 'url',
                    'index' => '0',
                    'parameters' => $params
                ];
            }

            $payload = [
                'messaging_product' => 'whatsapp',
                'recipient_type' => 'individual',
                'to' => $to,
                'type' => 'template',
                'template' => [
                    'name' => $templateName,
                    'language' => [
                        'code' => $languageCode
                    ]
                ]
            ];

            if (!empty($components)) {
                $payload['template']['components'] = $components;
            }

            try {
                $response = Http::withToken($token)
                    ->post($url, $payload);

                if ($response->successful()) {
                    return true;
                }

                $resBody = $response->body();
                Log::error("WhatsappService (Meta Template) failed on attempt {$attempt}: " . $resBody);

                $resData = $response->json();
                $metaError = $resData['error']['message'] ?? 'Meta API template error: ' . $resBody;
                $this->lastError = $metaError . ' | Payload: ' . json_encode($payload);

                // Cek jika terjadi error ketidakcocokan parameter (error 132000)
                $isParamMismatch = (isset($resData['error']['code']) && $resData['error']['code'] == 132000)
                    || str_contains($metaError, '132000')
                    || str_contains(strtolower($metaError), 'parameter');

                if ($isParamMismatch) {
                    if ($attempt === 1 && !empty($currentButtonParams)) {
                        // Fallback 1: Coba kirim tanpa button parameter
                        $currentButtonParams = [];
                        $attempt = 2;
                        continue;
                    } elseif ($attempt <= 2 && !empty($currentHeaderParams)) {
                        // Fallback 2: Coba kirim tanpa header parameter (kembalikan button parameter jika ada)
                        $currentHeaderParams = [];
                        $currentButtonParams = $buttonParams;
                        $attempt = 3;
                        continue;
                    } elseif ($attempt === 3 && !empty($buttonParams) && !empty($headerParams)) {
                        // Fallback 3: Coba kirim tanpa header AND tanpa button parameter
                        $currentHeaderParams = [];
                        $currentButtonParams = [];
                        $attempt = 4;
                        continue;
                    }
                }

                if (isset($resData['error']['code']) && $resData['error']['code'] == 131030) {
                    $this->lastError = 'Nomor HP tujuan belum terdaftar di whitelist Sandbox Meta Anda. Silakan buka Meta for Developers -> API Setup -> bagian "To" -> pilih "Manage phone number list" dan tambahkan nomor ini agar bisa menerima pesan uji coba dari akun sandbox.';
                }

                return false;
            } catch (\Exception $e) {
                $this->lastError = 'Meta API template exception: ' . $e->getMessage();
                Log::error('WhatsappService (Meta Template) exception: ' . $e->getMessage());
                return false;
            }
        }

        return false;
    }
}
