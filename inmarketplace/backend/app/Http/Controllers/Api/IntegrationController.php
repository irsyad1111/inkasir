<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Tenant;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class IntegrationController extends Controller
{
    /**
     * GET /api/admin/integrations
     * Fetch all integration settings for the current tenant.
     */
    public function index(Request $request)
    {
        $tenant = $this->resolveTenantAndModule($request);
        $settings = $this->getSettings($tenant);

        $waConfig = $settings['whatsapp_integration'] ?? [];
        $waStatus = $this->getWhatsAppStatus($tenant->slug);

        $whatsappData = [
            'enabled'          => (bool) ($waConfig['enabled'] ?? false),
            'sender_name'      => $waConfig['sender_name'] ?? $tenant->name,
            'status'           => $waStatus['status'],
            'qr_available'     => $waStatus['qr_available'],
            'qr_image'         => $waStatus['qr_image'],
            'connected_number' => $waStatus['connected_number'],
            'connected_name'   => $waStatus['connected_name'],
        ];

        return response()->json([
            'success'  => true,
            'whatsapp' => $whatsappData,
            'duitku'   => $this->maskDuitkuSettings($settings['duitku_integration'] ?? []),
            'tiktok'   => $this->getTikTokStatus($settings['tiktok_integration'] ?? []),
        ]);
    }

    /**
     * POST /api/admin/integrations/whatsapp
     * Save WhatsApp (InWhatsApp) per-merchant configuration.
     */
    public function saveWhatsapp(Request $request)
    {
        $tenant = $this->resolveTenantAndModule($request);

        $validated = $request->validate([
            'enabled'     => 'boolean',
            'sender_name' => 'nullable|string|max:150',
        ]);

        $settings = $this->getSettings($tenant);
        $settings['whatsapp_integration'] = [
            'enabled'     => $validated['enabled'] ?? false,
            'device_url'  => env('INWHATSAPP_URL', 'http://localhost:5001'),
            'api_key'     => env('INWHATSAPP_API_KEY', 'inwhatsapp_secret'),
            'sender_name' => trim($validated['sender_name'] ?? $tenant->name),
        ];

        $tenant->settings = $settings;
        $tenant->save();

        Log::info("Tenant [{$tenant->slug}] updated WhatsApp integration settings.");

        $waStatus = $this->getWhatsAppStatus($tenant->slug);
        $whatsappData = [
            'enabled'          => (bool) ($settings['whatsapp_integration']['enabled'] ?? false),
            'sender_name'      => $settings['whatsapp_integration']['sender_name'],
            'status'           => $waStatus['status'],
            'qr_available'     => $waStatus['qr_available'],
            'qr_image'         => $waStatus['qr_image'],
            'connected_number' => $waStatus['connected_number'],
            'connected_name'   => $waStatus['connected_name'],
        ];

        return response()->json([
            'success' => true,
            'message' => 'Konfigurasi WhatsApp berhasil disimpan.',
            'whatsapp' => $whatsappData,
        ]);
    }

    /**
     * POST /api/admin/integrations/whatsapp/disconnect
     * Disconnect/logout the WhatsApp session for the current tenant.
     */
    public function disconnectWhatsapp(Request $request)
    {
        $tenant = $this->resolveTenantAndModule($request);
        $inwhatsappUrl = env('INWHATSAPP_URL', 'http://localhost:5001');
        $inwhatsappApiKey = env('INWHATSAPP_API_KEY', 'inwhatsapp_secret');

        try {
            $response = Http::timeout(10)->withHeaders([
                'Authorization' => $inwhatsappApiKey,
            ])->post(rtrim($inwhatsappUrl, '/') . '/api/logout', [
                'sessionId' => $tenant->slug
            ]);

            if ($response->successful()) {
                return response()->json([
                    'success' => true,
                    'message' => 'WhatsApp berhasil diputus.',
                ]);
            }
        } catch (\Exception $e) {
            Log::error("Failed to disconnect WhatsApp for tenant [{$tenant->slug}]: " . $e->getMessage());
        }

        return response()->json([
            'success' => false,
            'message' => 'Gagal memutus koneksi WhatsApp. Silakan coba lagi.',
        ], 500);
    }

    /**
     * POST /api/admin/integrations/duitku
     * Save Duitku per-merchant configuration.
     */
    public function saveDuitku(Request $request)
    {
        $tenant = $this->resolveTenantAndModule($request);

        $validated = $request->validate([
            'enabled'       => 'boolean',
            'merchant_code' => 'nullable|string|max:100',
            'api_key'       => 'nullable|string|max:500',
            'sandbox'       => 'boolean',
        ]);

        $settings = $this->getSettings($tenant);

        // Preserve existing api_key if blank (masked) was sent
        $existingApiKey = $settings['duitku_integration']['api_key'] ?? '';
        $newApiKey = trim($validated['api_key'] ?? '');
        if ($newApiKey === '' || $newApiKey === '••••••••') {
            $newApiKey = $existingApiKey;
        }

        $settings['duitku_integration'] = [
            'enabled'       => $validated['enabled'] ?? false,
            'merchant_code' => trim($validated['merchant_code'] ?? ''),
            'api_key'       => $newApiKey,
            'sandbox'       => $validated['sandbox'] ?? true,
        ];

        $tenant->settings = $settings;
        $tenant->save();

        Log::info("Tenant [{$tenant->slug}] updated Duitku integration settings.");

        return response()->json([
            'success' => true,
            'message' => 'Konfigurasi Duitku berhasil disimpan.',
            'duitku'  => $this->maskDuitkuSettings($settings['duitku_integration']),
        ]);
    }

    /**
     * GET /api/admin/integrations/whatsapp/test
     * Send a WhatsApp test message using the tenant's configured InWhatsApp device.
     */
    public function testWhatsapp(Request $request)
    {
        $tenant = $this->resolveTenantAndModule($request);
        $testPhone = trim($request->query('phone', ''));

        $deviceUrl = env('INWHATSAPP_URL', 'http://localhost:5001');
        $apiKey    = env('INWHATSAPP_API_KEY', 'inwhatsapp_secret');

        if (empty($deviceUrl) || empty($apiKey)) {
            return response()->json([
                'success' => false,
                'message' => 'Layanan WhatsApp belum siap di server.',
            ], 422);
        }

        if (empty($testPhone)) {
            return response()->json([
                'success' => false,
                'message' => 'Parameter phone diperlukan untuk test pengiriman pesan.',
            ], 422);
        }

        // Normalize phone
        $testPhone = preg_replace('/\D/', '', $testPhone);
        if (str_starts_with($testPhone, '0')) {
            $testPhone = '62' . substr($testPhone, 1);
        } elseif (!str_starts_with($testPhone, '62')) {
            $testPhone = '62' . $testPhone;
        }

        $message = "✅ *Test Koneksi WhatsApp {$tenant->name}*\n\nIntegrasi WhatsApp InMarketplace berhasil terhubung!\n\n_Pesan ini dikirim secara otomatis untuk verifikasi._";

        try {
            $response = Http::timeout(10)->withHeaders([
                'Authorization' => $apiKey,
            ])->post(rtrim($deviceUrl, '/') . '/api/send?sessionId=' . $tenant->slug, [
                'number'  => $testPhone,
                'message' => $message,
            ]);

            if ($response->successful()) {
                return response()->json([
                    'success' => true,
                    'message' => "Pesan test berhasil dikirim ke {$testPhone} via WhatsApp.",
                ]);
            }

            return response()->json([
                'success' => false,
                'message' => 'InWhatsApp merespons dengan error: ' . ($response->json('message') ?? $response->body()),
            ], 422);

        } catch (\Exception $e) {
            Log::error("WhatsApp test failed for tenant [{$tenant->slug}]: " . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Koneksi ke InWhatsApp gagal: ' . $e->getMessage(),
            ], 500);
        }
    }

    /**
     * POST /api/admin/integrations/tiktok/disconnect
     * Disconnect TikTok Shop integration for the tenant.
     */
    public function disconnectTikTok(Request $request)
    {
        $tenant = $this->resolveTenantAndModule($request);
        $settings = $this->getSettings($tenant);

        $settings['tiktok_integration'] = [
            'connected'    => false,
            'access_token' => null,
            'shop_id'      => null,
            'shop_cipher'  => null,
            'shop_name'    => null,
            'warehouse_id' => $settings['tiktok_integration']['warehouse_id'] ?? null,
        ];

        $tenant->settings = $settings;
        $tenant->save();

        return response()->json([
            'success' => true,
            'message' => 'TikTok Shop berhasil diputus.',
        ]);
    }

    // ─── Private Helpers ────────────────────────────────────────────────────────

    private function getSettings(Tenant $tenant): array
    {
        $settings = $tenant->settings;
        if (is_string($settings)) {
            $settings = json_decode($settings, true) ?? [];
        }
        return is_array($settings) ? $settings : [];
    }

    private function maskDuitkuSettings(array $duitku): array
    {
        if (!empty($duitku['api_key'])) {
            $duitku['api_key'] = '••••••••'; // Mask API key in responses
        }
        return $duitku;
    }

    private function getTikTokStatus(array $tiktok): array
    {
        return [
            'connected'  => !empty($tiktok['connected']),
            'shop_name'  => $tiktok['shop_name'] ?? null,
            'shop_id'    => $tiktok['shop_id'] ?? null,
        ];
    }

    private function getWhatsAppStatus(string $tenantSlug): array
    {
        $inwhatsappUrl = env('INWHATSAPP_URL', 'http://localhost:5001');
        $inwhatsappApiKey = env('INWHATSAPP_API_KEY', 'inwhatsapp_secret');

        try {
            // Get QR / connection status
            // Get QR / connection status
            $statusResponse = Http::timeout(5)->get(rtrim($inwhatsappUrl, '/') . '/status', [
                'sessionId' => $tenantSlug,
                'init'      => 'true'
            ]);

            if ($statusResponse->successful()) {
                $statusData = $statusResponse->json();
                $status = $statusData['status'] ?? 'disconnected';
                
                // Fallback: If status is disconnected and no QR is generated yet,
                // trigger /qr endpoint to force-start the connection session
                if ($status === 'disconnected' && empty($statusData['qr_available'])) {
                    Http::timeout(3)->get(rtrim($inwhatsappUrl, '/') . '/qr', [
                        'sessionId' => $tenantSlug,
                        'embed'     => 'true'
                    ]);
                    
                    // Re-fetch status once quickly
                    $statusResponse = Http::timeout(5)->get(rtrim($inwhatsappUrl, '/') . '/status', [
                        'sessionId' => $tenantSlug
                    ]);
                    if ($statusResponse->successful()) {
                        $statusData = $statusResponse->json();
                        $status = $statusData['status'] ?? 'disconnected';
                    }
                }
                
                $connectedNumber = null;
                $connectedName = null;

                if ($status === 'connected') {
                    // Try to fetch connected account info
                    $infoResponse = Http::timeout(5)->withHeaders([
                        'Authorization' => $inwhatsappApiKey,
                    ])->get(rtrim($inwhatsappUrl, '/') . '/api/connected-info', [
                        'sessionId' => $tenantSlug
                    ]);

                    if ($infoResponse->successful()) {
                        $infoData = $infoResponse->json();
                        if (!empty($infoData['connected'])) {
                            $connectedNumber = $infoData['user']['id'] ?? null;
                            $connectedName = $infoData['user']['name'] ?? null;
                        }
                    }
                }

                return [
                    'status'           => $status,
                    'qr_available'     => $statusData['qr_available'] ?? false,
                    'qr_image'         => $statusData['qr_image'] ?? null,
                    'connected_number' => $connectedNumber,
                    'connected_name'   => $connectedName,
                ];
            }
        } catch (\Exception $e) {
            Log::warning("Failed to check InWhatsApp status for {$tenantSlug}: " . $e->getMessage());
        }

        return [
            'status'           => 'disconnected',
            'qr_available'     => false,
            'qr_image'         => null,
            'connected_number' => null,
            'connected_name'   => null,
        ];
    }
}
