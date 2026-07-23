<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Tenant;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class StoreSettingsController extends Controller
{
    /**
     * Resolve tenant_id dari user atau employee profile.
     */
    private function resolveTenantId(Request $request): ?int
    {
        $user     = $request->user();
        $tenantId = $user->tenant_id;
        if (!$tenantId) {
            $employee = \App\Models\Employee::where('user_id', $user->id)->first();
            $tenantId = $employee?->tenant_id;
        }
        return $tenantId ? (int) $tenantId : null;
    }

    /**
     * Nilai default untuk semua settings toko.
     */
    private function getDefaults(): array
    {
        return [
            // ── Jenis Usaha ───────────────────────────────
            'business_type'            => 'retail', // retail | fnb | salon | other
            'business_type_label'      => '',
            // ── FnB (Warung Makan / Restoran) ─────────────
            'fnb_order_type_enabled'   => true,
            'fnb_table_enabled'        => true,
            'fnb_table_count'          => 10,
            'fnb_service_charge'       => 0,
            'self_order_qris_active'   => false,
            'self_order_primary_color' => '#f06209',
            'self_order_header_color'  => '#0f172a',
            'self_order_template'      => 'modern',
            'self_order_promo_enabled' => false,
            'self_order_promo_text'    => '',
            // ── Nota / Struk ──────────────────────────────
            'receipt_header'           => 'Terima kasih telah berbelanja!',
            'receipt_footer'           => 'Barang yang sudah dibeli tidak dapat dikembalikan',
            'receipt_show_logo'        => true,
            'receipt_show_address'     => true,
            'receipt_show_phone'       => true,
            'receipt_show_email'       => false,
            'social_media'             => '',
            'receipt_tax_label'        => 'PPN',
            // ── Printer ───────────────────────────────────
            'printer_paper_width'      => '80',
            'printer_auto_print'       => false,
            'printer_mode'             => 'browser',
            'print_receipt'            => true,
            'print_queue'              => true,
            'print_kitchen'            => true,
            // ── Tax / PPN ─────────────────────────────────
            'tax_enabled'              => false,
            'tax_rate'                 => 0,
            'tax_type'                 => 'exclusive',
            'tax_label'                => 'PPN',
            // ── Payment Methods ───────────────────────────
            'payment_cash_active'          => true,
            'payment_qris_manual_active'   => false,
            'payment_qris_manual_image'    => null,
            'payment_bank_active'          => false,
            'payment_bank_name'            => '',
            'payment_bank_account_name'    => '',
            'payment_bank_account_number'  => '',
            'payment_ipaymu_active'        => false,
            'payment_ipaymu_va'            => '',
            'payment_ipaymu_api_key'       => '',
            'payment_ipaymu_sandbox'       => true,
            'payment_duitku_merchant_code' => '',
            'payment_duitku_api_key'       => '',
            'payment_duitku_sandbox'       => true,
            'payment_qris_shared_active'   => false,
            // ── WA & Integrasi Baru ──────────────────────
            'fonnte_token'                 => '',
            'send_receipt_wa'              => false,
            'send_receipt_email'           => false,
            'enable_member_points'         => false,
            'blast_delay'                  => 15,
            // ── Tampilan Kasir ───────────────────────────
            'kasir_primary_color'          => '#C23A00',
            'kasir_bg_color'               => '#FDFCFB',
            'kasir_product_layout'         => 'grid',
            'kasir_card_size'              => 'medium',
            'kasir_show_product_image'     => true,
            'kasir_button_style'           => 'solid',
            'kasir_show_cashier_name'      => true,
            'kasir_theme_mode'             => 'light',
            // ── Absensi ──────────────────────────────────
            'attendance_require_location'      => false,
            'attendance_require_selfie'        => false,
            'attendance_location_lat'          => null,
            'attendance_location_lng'          => null,
            'attendance_location_radius'       => 100,
            'attendance_clock_in_enabled'      => false,
            'attendance_clock_in_start'        => '07:00',
            'attendance_clock_in_end'          => '10:00',
            'attendance_clock_out_start'       => '16:00',
            'attendance_clock_out_end'         => '20:00',
        ];
    }

    /**
     * GET /admin/store-settings
     * Ambil data pengaturan toko saat ini.
     */
    public function show(Request $request)
    {
        $tenantId = $this->resolveTenantId($request);
        if (!$tenantId) {
            return response()->json(['message' => 'Tenant tidak ditemukan.'], 404);
        }

        $tenant   = Tenant::findOrFail($tenantId);
        $settings = $tenant->settings ?? [];

        $activeSub = $tenant->activeSubscription()->with('plan')->first();
        $hasSharedQris = $activeSub && $activeSub->plan ? (bool)$activeSub->plan->has_shared_qris : false;

        $planFeatures = $activeSub && $activeSub->plan ? [
            'has_manual_transaction' => (bool)$activeSub->plan->has_manual_transaction,
            'has_kasbon'             => (bool)$activeSub->plan->has_kasbon,
            'has_fnb_features'       => (bool)$activeSub->plan->has_fnb_features,
            'has_cash_reconciliation'=> (bool)$activeSub->plan->has_cash_reconciliation,
        ] : [
            'has_manual_transaction' => true,
            'has_kasbon'             => true,
            'has_fnb_features'       => true,
            'has_cash_reconciliation'=> true,
        ];

        $mergedSettings = array_merge($this->getDefaults(), $settings);
        if (($tenant->qris_status ?? '') === 'approved' && !isset($settings['payment_qris_shared_active'])) {
            $mergedSettings['payment_qris_shared_active'] = true;
        }

        return response()->json([
            'tenant_id' => (int) $tenantId,
            'name'     => $tenant->name,
            'slug'     => $tenant->slug,
            'logo'     => $tenant->logo ? Storage::disk('public')->url($tenant->logo) : null,
            'phone'    => $tenant->phone,
            'address'  => $tenant->address,
            'email'    => $tenant->email,
            'ppob_enabled' => false,
            'qris_status' => $tenant->qris_status ?? 'unverified',
            'has_shared_qris' => $hasSharedQris,
            'plan_features' => $planFeatures,
            // Merge defaults + data tersimpan (tersimpan menang)
            'settings' => $mergedSettings,
        ]);
    }

    /**
     * PUT /admin/store-settings
     * Simpan pengaturan toko (info & nota).
     */
    public function update(Request $request)
    {
        $tenantId = $this->resolveTenantId($request);
        if (!$tenantId) {
            return response()->json(['message' => 'Tenant tidak ditemukan.'], 404);
        }

        $tenant = Tenant::findOrFail($tenantId);

        $data = $request->validate([
            'name'                          => 'sometimes|string|max:255',
            'phone'                         => 'nullable|string|max:50',
            'address'                       => 'nullable|string|max:500',
            'email'                         => 'nullable|email|max:255',
            // Business type
            'settings.business_type'           => 'nullable|in:retail,fnb,salon,other',
            'settings.business_type_label'     => 'nullable|string|max:100',
            // FnB settings
            'settings.fnb_order_type_enabled'  => 'nullable|boolean',
            'settings.fnb_table_enabled'       => 'nullable|boolean',
            'settings.fnb_table_count'         => 'nullable|integer|min:1|max:500',
            'settings.fnb_service_charge'      => 'nullable|numeric|min:0|max:100',
            'settings.self_order_qris_active'  => 'nullable|boolean',
            'settings.self_order_primary_color' => 'nullable|string|max:20',
            'settings.self_order_header_color' => 'nullable|string|max:20',
            'settings.self_order_template'      => 'nullable|string|in:modern,classic,dark',
            'settings.self_order_promo_enabled' => 'nullable|boolean',
            'settings.self_order_promo_text'    => 'nullable|string|max:200',
            'settings.self_order_promo_image'   => 'nullable|string|max:255',
            // Nota
            'settings.receipt_header'          => 'nullable|string|max:300',
            'settings.receipt_footer'          => 'nullable|string|max:300',
            'settings.receipt_show_logo'       => 'nullable|boolean',
            'settings.receipt_show_address'    => 'nullable|boolean',
            'settings.receipt_show_phone'      => 'nullable|boolean',
            'settings.receipt_show_email'      => 'nullable|boolean',
            'settings.social_media'            => 'nullable|string|max:100',
            'settings.receipt_tax_label'       => 'nullable|string|max:20',
            // Printer
            'settings.printer_paper_width'     => 'nullable|in:58,80',
            'settings.printer_auto_print'      => 'nullable|boolean',
            'settings.printer_mode'            => 'nullable|in:browser,usb',
            'settings.print_receipt'            => 'nullable|boolean',
            'settings.print_queue'              => 'nullable|boolean',
            'settings.print_kitchen'            => 'nullable|boolean',
            // Tax
            'settings.tax_enabled'             => 'nullable|boolean',
            'settings.tax_rate'                => 'nullable|numeric|min:0|max:100',
            'settings.tax_type'                => 'nullable|in:exclusive,inclusive',
            'settings.tax_label'               => 'nullable|string|max:50',
            // Payment methods
            'settings.payment_cash_active'          => 'nullable|boolean',
            'settings.payment_qris_manual_active'   => 'nullable|boolean',
            'settings.payment_bank_active'          => 'nullable|boolean',
            'settings.payment_bank_name'            => 'nullable|string|max:100',
            'settings.payment_bank_account_name'    => 'nullable|string|max:150',
            'settings.payment_bank_account_number'  => 'nullable|string|max:50',
            'settings.payment_ipaymu_active'        => 'nullable|boolean',
            'settings.payment_ipaymu_va'            => 'nullable|string|max:100',
            'settings.payment_ipaymu_api_key'       => 'nullable|string|max:200',
            'settings.payment_ipaymu_sandbox'       => 'nullable|boolean',
            'settings.payment_duitku_merchant_code' => 'nullable|string|max:100',
            'settings.payment_duitku_api_key'       => 'nullable|string|max:200',
            'settings.payment_duitku_sandbox'       => 'nullable|boolean',
            'settings.payment_qris_shared_active'   => 'nullable|boolean',
            // WhatsApp & Member points
            'settings.fonnte_token'                 => 'nullable|string|max:200',
            'settings.send_receipt_wa'              => 'nullable|boolean',
            'settings.send_receipt_email'           => 'nullable|boolean',
            'settings.enable_member_points'         => 'nullable|boolean',
            'settings.blast_delay'                  => 'nullable|integer|min:1|max:300',
            // Tampilan Kasir
            'settings.kasir_primary_color'          => 'nullable|string|max:50',
            'settings.kasir_bg_color'               => 'nullable|string|max:50',
            'settings.kasir_product_layout'         => 'nullable|in:grid,list',
            'settings.kasir_card_size'              => 'nullable|in:small,medium,large',
            'settings.kasir_show_product_image'     => 'nullable|boolean',
            'settings.kasir_button_style'           => 'nullable|in:solid,outline,rounded',
            'settings.kasir_show_cashier_name'      => 'nullable|boolean',
            'settings.kasir_theme_mode'             => 'nullable|in:light,dark',
            // Absensi
            'settings.attendance_require_location'      => 'nullable|boolean',
            'settings.attendance_require_selfie'        => 'nullable|boolean',
            'settings.attendance_location_lat'          => 'nullable|numeric|between:-90,90',
            'settings.attendance_location_lng'          => 'nullable|numeric|between:-180,180',
            'settings.attendance_location_radius'       => 'nullable|integer|min:10|max:5000',
            'settings.attendance_clock_in_enabled'      => 'nullable|boolean',
            'settings.attendance_clock_in_start'        => 'nullable|string|max:5',
            'settings.attendance_clock_in_end'          => 'nullable|string|max:5',
            'settings.attendance_clock_out_start'       => 'nullable|string|max:5',
            'settings.attendance_clock_out_end'         => 'nullable|string|max:5',
        ]);

        // Update kolom langsung
        $tenantData = [];
        foreach (['name', 'phone', 'address', 'email'] as $field) {
            if (isset($data[$field])) {
                $tenantData[$field] = $data[$field];
            }
        }

        // Merge settings JSON
        if (isset($data['settings'])) {
            $existingSettings = $tenant->settings ?? [];

            // Server-side check for payment_qris_shared_active
            $isSharedQrisPreviouslyActive = !empty($existingSettings['payment_qris_shared_active']);
            $isSharedQrisNewActive = !empty($data['settings']['payment_qris_shared_active']);
            if ($isSharedQrisNewActive && !$isSharedQrisPreviouslyActive) {
                $activeSub = $tenant->activeSubscription()->with('plan')->first();
                $hasSharedQris = $activeSub && $activeSub->plan ? (bool)$activeSub->plan->has_shared_qris : false;
                $qrisStatus = $tenant->qris_status ?? 'unverified';

                if (!$hasSharedQris || $qrisStatus !== 'approved') {
                    return response()->json([
                        'message' => 'Gagal mengaktifkan QRIS Terpusat. Status KYC Anda belum disetujui (Approved) atau paket lisensi Anda tidak mendukung fitur ini.'
                    ], 403);
                }
            }

            // Server-side check for self_order_qris_active
            $isSelfOrderQrisPreviouslyActive = !empty($existingSettings['self_order_qris_active']);
            $isSelfOrderQrisNewActive = !empty($data['settings']['self_order_qris_active']);
            if ($isSelfOrderQrisNewActive && !$isSelfOrderQrisPreviouslyActive) {
                $activeSub = $tenant->activeSubscription()->with('plan')->first();
                $hasSharedQris = $activeSub && $activeSub->plan ? (bool)$activeSub->plan->has_shared_qris : false;
                $qrisStatus = $tenant->qris_status ?? 'unverified';
                
                // Get manual QRIS state (check input first, fallback to existing settings)
                $isManualQrisActive = isset($data['settings']['payment_qris_manual_active'])
                    ? (bool)$data['settings']['payment_qris_manual_active']
                    : (!empty($existingSettings['payment_qris_manual_active']) && $existingSettings['payment_qris_manual_active']);

                if ((!$hasSharedQris || $qrisStatus !== 'approved') && !$isManualQrisActive) {
                    return response()->json([
                        'message' => 'Gagal mengaktifkan Pembayaran QRIS Mandiri. Anda harus mengaktifkan QRIS Terpusat (KYC disetujui) atau QRIS Manual terlebih dahulu.'
                    ], 403);
                }
            }

            // Force print_kitchen and print_queue to false if business_type is not fnb (resto)
            $bizType = $data['settings']['business_type'] ?? $existingSettings['business_type'] ?? 'retail';
            if ($bizType !== 'fnb') {
                $data['settings']['print_kitchen'] = false;
                $data['settings']['print_queue'] = false;
            }

            $tenantData['settings'] = array_merge($existingSettings, $data['settings']);

            // Sync status MemberPointConfig jika enable_member_points diubah
            if (isset($data['settings']['enable_member_points'])) {
                \App\Models\MemberPointConfig::updateOrCreate(
                    ['tenant_id' => $tenantId],
                    ['is_enabled' => (bool)$data['settings']['enable_member_points']]
                );
            }
        }

        $tenant->update($tenantData);

        // Sync settings to InMarketplace if the module is active
        if ($tenant->hasModule('inmarketplace')) {
            try {
                $inmarketplaceUrl = \App\Models\SystemSetting::getVal('inmarketplace_backend_url') 
                    ?? env('INMARKETPLACE_API_URL') 
                    ?? 'http://127.0.0.1:8001';
                
                \Illuminate\Support\Facades\Http::timeout(3)->post(rtrim($inmarketplaceUrl, '/') . '/api/internal/sync-settings', [
                    'tenant_id' => $tenant->id,
                    'name'      => $tenant->name,
                    'slug'      => $tenant->slug,
                    'logo'      => $tenant->logo,
                    'email'     => $tenant->email,
                    'phone'     => $tenant->phone,
                    'address'   => $tenant->address,
                    'city'      => $tenant->city,
                    'province'  => $tenant->province,
                    'settings'  => $tenant->settings,
                ]);
            } catch (\Exception $e) {
                \Illuminate\Support\Facades\Log::error("Failed to sync settings to InMarketplace: " . $e->getMessage());
            }
        }

        return response()->json(['message' => 'Pengaturan toko berhasil disimpan.']);
    }

    /**
     * POST /admin/store-settings/qris-image
     * Upload gambar QRIS toko.
     */
    public function uploadQrisImage(Request $request)
    {
        $tenantId = $this->resolveTenantId($request);
        if (!$tenantId) {
            return response()->json(['message' => 'Tenant tidak ditemukan.'], 404);
        }

        $request->validate([
            'qris_image' => 'required|image|mimes:jpeg,jpg,png,webp|max:2048',
        ]);

        $tenant = Tenant::findOrFail($tenantId);

        $existingSettings = $tenant->settings ?? [];
        if (!empty($existingSettings['payment_qris_manual_image']) && Storage::disk('public')->exists($existingSettings['payment_qris_manual_image'])) {
            Storage::disk('public')->delete($existingSettings['payment_qris_manual_image']);
        }

        $path = $request->file('qris_image')->store("qris/tenant_{$tenantId}", 'public');

        $existingSettings['payment_qris_manual_image'] = $path;
        $tenant->update(['settings' => $existingSettings]);

        return response()->json([
            'message'    => 'Gambar QRIS berhasil diupload.',
            'qris_image' => Storage::disk('public')->url($path),
            'qris_path'  => $path,
        ]);
    }

    /**
     * POST /admin/store-settings/logo
     * Upload logo toko.
     */
    public function uploadLogo(Request $request)
    {
        $tenantId = $this->resolveTenantId($request);
        if (!$tenantId) {
            return response()->json(['message' => 'Tenant tidak ditemukan.'], 404);
        }

        $request->validate([
            'logo' => 'required|image|mimes:jpeg,jpg,png,webp|max:2048',
        ]);

        $tenant = Tenant::findOrFail($tenantId);

        if ($tenant->logo && Storage::disk('public')->exists($tenant->logo)) {
            Storage::disk('public')->delete($tenant->logo);
        }

        $path = $request->file('logo')->store("logos/tenant_{$tenantId}", 'public');
        $tenant->update(['logo' => $path]);

        return response()->json([
            'message' => 'Logo berhasil diupload.',
            'logo'    => Storage::disk('public')->url($path),
        ]);
    }

    /**
     * POST /admin/store-settings/promo-banner
     * Upload promo banner image.
     */
    public function uploadPromoBanner(Request $request)
    {
        $tenantId = $this->resolveTenantId($request);
        if (!$tenantId) {
            return response()->json(['message' => 'Tenant tidak ditemukan.'], 404);
        }

        $request->validate([
            'image' => 'required|image|mimes:jpeg,jpg,png,webp|max:3072',
        ]);

        $tenant = Tenant::findOrFail($tenantId);
        $settings = $tenant->settings ?? [];

        // Delete old promo banner if exists
        if (isset($settings['self_order_promo_image']) && Storage::disk('public')->exists($settings['self_order_promo_image'])) {
            Storage::disk('public')->delete($settings['self_order_promo_image']);
        }

        $path = $request->file('image')->store("promo/tenant_{$tenantId}", 'public');
        $settings['self_order_promo_image'] = $path;
        
        $tenant->update(['settings' => $settings]);

        return response()->json([
            'message' => 'Banner promo berhasil diupload.',
            'image_url' => Storage::disk('public')->url($path),
            'image_path' => $path
        ]);
    }

    /**
     * POST /api/internal/sync-settings
     * Sync tenant settings from module (InMarketplace/etc).
     */
    public function syncSettingsFromModule(Request $request)
    {
        $tenantId = $request->input('tenant_id');
        $tenant = Tenant::findOrFail($tenantId);
        
        $settings = $request->input('settings', []);
        $tenant->update(['settings' => $settings]);
        
        return response()->json(['success' => true, 'message' => 'Settings synced to InKasir successfully.']);
    }
}
