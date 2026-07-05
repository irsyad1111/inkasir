<?php

namespace App\Services;

use App\Models\SystemSetting;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class WhatsappService
{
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
            Log::warning('WhatsappService: Recipient phone number is empty after sanitization.');
            return false;
        }

        $gateway = SystemSetting::getVal('whatsapp_gateway', 'inwhatsapp');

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

            Log::error('WhatsappService (InWhatsApp) failed: ' . $response->body());
            return false;
        } catch (\Exception $e) {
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

            Log::error('WhatsappService (Meta) failed: ' . $response->body());
            return false;
        } catch (\Exception $e) {
            Log::error('WhatsappService (Meta) exception: ' . $e->getMessage());
            return false;
        }
    }
}
