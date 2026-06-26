<?php

namespace App\Services;

use App\Models\SystemSetting;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class FirebaseService
{
    /**
     * Get Firebase Service Account credentials.
     * Fallbacks: SystemSetting -> env('FIREBASE_CREDENTIALS') -> env variables.
     */
    protected function getCredentials(): ?array
    {
        // 1. Try from SystemSetting
        $settingJson = SystemSetting::getVal('firebase_credentials');
        if ($settingJson) {
            $data = json_decode($settingJson, true);
            if (is_array($data) && isset($data['project_id'], $data['private_key'], $data['client_email'])) {
                return $data;
            }
        }

        // 2. Try from env('FIREBASE_CREDENTIALS')
        $envJson = env('FIREBASE_CREDENTIALS');
        if ($envJson) {
            $data = json_decode($envJson, true);
            if (is_array($data) && isset($data['project_id'], $data['private_key'], $data['client_email'])) {
                return $data;
            }
        }

        // 3. Try individual env variables
        $projectId = env('FIREBASE_PROJECT_ID');
        $privateKey = env('FIREBASE_PRIVATE_KEY');
        $clientEmail = env('FIREBASE_CLIENT_EMAIL');

        if ($projectId && $privateKey && $clientEmail) {
            // Replace literal '\n' string to actual newline if set in .env
            $formattedKey = str_replace('\n', "\n", $privateKey);
            return [
                'project_id'   => $projectId,
                'private_key'  => $formattedKey,
                'client_email' => $clientEmail,
            ];
        }

        return null;
    }

    /**
     * Generate access token using OAuth2 JWT assertion.
     */
    public function getAccessToken(): ?string
    {
        $creds = $this->getCredentials();
        if (!$creds) {
            Log::error('Firebase credentials not configured.');
            return null;
        }

        $now = time();
        $jwtHeader = base64UrlEncode(json_encode(['alg' => 'RS256', 'typ' => 'JWT']));
        $jwtClaim = base64UrlEncode(json_encode([
            'iss'   => $creds['client_email'],
            'scope' => 'https://www.googleapis.com/auth/firebase.messaging',
            'aud'   => 'https://oauth2.googleapis.com/token',
            'exp'   => $now + 3600,
            'iat'   => $now,
        ]));

        $assertionInput = $jwtHeader . '.' . $jwtClaim;
        $signature = '';
        
        $privateKey = $creds['private_key'];
        if (!openssl_sign($assertionInput, $signature, $privateKey, OPENSSL_ALGO_SHA256)) {
            Log::error('FirebaseService: failed signing OAuth JWT assertion.');
            return null;
        }

        $jwt = $assertionInput . '.' . base64UrlEncode($signature);

        $response = Http::asForm()->post('https://oauth2.googleapis.com/token', [
            'grant_type' => 'urn:ietf:params:oauth:grant-type:jwt-bearer',
            'assertion'  => $jwt,
        ]);

        if ($response->failed()) {
            Log::error('FirebaseService: failed obtaining OAuth2 access token: ' . $response->body());
            return null;
        }

        return $response->json('access_token');
    }

    /**
     * Send FCM push notification.
     */
    public function sendNotification(string $deviceToken, string $title, string $body, array $data = []): array
    {
        $creds = $this->getCredentials();
        if (!$creds) {
            return ['success' => false, 'message' => 'Firebase credentials not configured.'];
        }

        $accessToken = $this->getAccessToken();
        if (!$accessToken) {
            return ['success' => false, 'message' => 'Failed to obtain Firebase access token.'];
        }

        $projectId = $creds['project_id'];
        $url = "https://fcm.googleapis.com/v1/projects/{$projectId}/messages:send";

        // Convert all data values to strings as required by FCM specification
        $stringData = [];
        foreach ($data as $key => $value) {
            $stringData[(string)$key] = (string)$value;
        }

        $payload = [
            'message' => [
                'token'        => $deviceToken,
                'notification' => [
                    'title' => $title,
                    'body'  => $body,
                ],
            ],
        ];

        if (!empty($stringData)) {
            $payload['message']['data'] = $stringData;
        }

        $response = Http::withToken($accessToken)
            ->post($url, $payload);

        if ($response->failed()) {
            $errorBody = $response->body();
            $errorJson = $response->json();
            $errorMsg = $errorJson['error']['message'] ?? $errorBody;
            Log::error("FirebaseService: Failed sending notification to token {$deviceToken}: " . $errorBody);
            return ['success' => false, 'message' => $errorMsg];
        }

        return ['success' => true, 'message' => 'Success'];
    }
}

/**
 * Helper base64UrlEncode function.
 */
if (!function_exists('App\Services\base64UrlEncode')) {
    function base64UrlEncode(string $data): string
    {
        return str_replace(['+', '/', '='], ['-', '_', ''], base64_encode($data));
    }
}
