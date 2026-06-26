<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\TenantModule;
use App\Models\Tenant;
use App\Models\SystemSetting;
use App\Services\DuitkuService;
use Illuminate\Http\Request;

class ModuleController extends Controller
{
    private function resolveTenantId(Request $request): ?int
    {
        $user = $request->user();
        $tenantId = $user->tenant_id;
        if (!$tenantId) {
            $employee = \App\Models\Employee::where('user_id', $user->id)->first();
            $tenantId = $employee?->tenant_id;
        }
        return $tenantId ? (int) $tenantId : null;
    }

    /**
     * GET /api/admin/modules
     * List all modules and current activation status.
     */
    public function index(Request $request)
    {
        $tenantId = $this->resolveTenantId($request);
        if (!$tenantId) {
            return response()->json(['message' => 'Tenant tidak ditemukan.'], 404);
        }

        $tenant = Tenant::findOrFail($tenantId);
        $activeModules = TenantModule::where('tenant_id', $tenantId)->get()->keyBy('module_key');

        $inwhatsappModule = $activeModules['inwhatsapp'] ?? null;
        $priceMonthly = (float) SystemSetting::getVal('inwhatsapp_price_monthly', 35000);
        $priceYearly = (float) SystemSetting::getVal('inwhatsapp_price_yearly', 350000);

        $inabsenModule = $activeModules['inabsen'] ?? null;
        $inabsenPriceMonthly = (float) SystemSetting::getVal('inabsen_price_monthly', 20000);
        $inabsenPriceYearly = (float) SystemSetting::getVal('inabsen_price_yearly', 200000);

        $inmarketplaceModule = $activeModules['inmarketplace'] ?? null;
        $inmarketplacePriceMonthly = (float) SystemSetting::getVal('inmarketplace_price_monthly', 50000);
        $inmarketplacePriceYearly = (float) SystemSetting::getVal('inmarketplace_price_yearly', 500000);

        $availableModules = [
            [
                'key' => 'inwhatsapp',
                'name' => 'InWhatsApp Gateway',
                'description' => 'Integrasi WhatsApp Gateway mandiri yang aman dengan antrean pengiriman ala manusia (humanized queues) dan simulasi mengetik untuk menghindari blokir WhatsApp.',
                'price_monthly' => $priceMonthly,
                'price_yearly' => $priceYearly,
                'is_active' => $inwhatsappModule ? $inwhatsappModule->isActive() : false,
                'expires_at' => $inwhatsappModule && $inwhatsappModule->expires_at ? $inwhatsappModule->expires_at->format('Y-m-d H:i:s') : null,
                'status' => $inwhatsappModule ? $inwhatsappModule->status : 'inactive',
                'payment_status' => $inwhatsappModule ? $inwhatsappModule->payment_status : 'unpaid',
                'checkout_url' => ($inwhatsappModule && $inwhatsappModule->status === 'pending') ? ($inwhatsappModule->payment_data['url'] ?? null) : null,
            ],
            [
                'key' => 'inabsen',
                'name' => 'InAbsen (Modul Absensi)',
                'description' => 'Sistem absensi selfie karyawan berbasis lokasi (GPS) yang terintegrasi dengan pengenalan wajah (face detection) untuk menghindari kecurangan.',
                'price_monthly' => $inabsenPriceMonthly,
                'price_yearly' => $inabsenPriceYearly,
                'is_active' => $inabsenModule ? $inabsenModule->isActive() : false,
                'expires_at' => $inabsenModule && $inabsenModule->expires_at ? $inabsenModule->expires_at->format('Y-m-d H:i:s') : null,
                'status' => $inabsenModule ? $inabsenModule->status : 'inactive',
                'payment_status' => $inabsenModule ? $inabsenModule->payment_status : 'unpaid',
                'checkout_url' => ($inabsenModule && $inabsenModule->status === 'pending') ? ($inabsenModule->payment_data['url'] ?? null) : null,
            ],
            [
                'key' => 'inmarketplace',
                'name' => 'InMarketplace (E-Commerce)',
                'description' => 'Integrasikan inventaris toko fisik Anda dengan website e-commerce instan siap pakai. Terima order online otomatis langsung ke kasir.',
                'price_monthly' => $inmarketplacePriceMonthly,
                'price_yearly' => $inmarketplacePriceYearly,
                'is_active' => $inmarketplaceModule ? $inmarketplaceModule->isActive() : false,
                'expires_at' => $inmarketplaceModule && $inmarketplaceModule->expires_at ? $inmarketplaceModule->expires_at->format('Y-m-d H:i:s') : null,
                'status' => $inmarketplaceModule ? $inmarketplaceModule->status : 'inactive',
                'payment_status' => $inmarketplaceModule ? $inmarketplaceModule->payment_status : 'unpaid',
                'checkout_url' => ($inmarketplaceModule && $inmarketplaceModule->status === 'pending') ? ($inmarketplaceModule->payment_data['url'] ?? null) : null,
            ]
        ];

        return response()->json([
            'modules' => $availableModules
        ]);
    }

    /**
     * POST /api/admin/modules/{module_key}/activate
     * Activate/subscribe to a module.
     */
    public function activate(Request $request, DuitkuService $duitku, $moduleKey)
    {
        $tenantId = $this->resolveTenantId($request);
        if (!$tenantId) {
            return response()->json(['message' => 'Tenant tidak ditemukan.'], 404);
        }

        if (!in_array($moduleKey, ['inwhatsapp', 'inabsen', 'inmarketplace'])) {
            return response()->json(['message' => 'Modul tidak dikenal.'], 404);
        }

        $billingCycle = $request->input('billing_cycle', 'monthly'); // monthly or yearly
        $durationDays = $billingCycle === 'yearly' ? 365 : 30;

        $defaultMonthly = $moduleKey === 'inabsen' ? 20000 : ($moduleKey === 'inmarketplace' ? 50000 : 35000);
        $defaultYearly = $moduleKey === 'inabsen' ? 200000 : ($moduleKey === 'inmarketplace' ? 500000 : 350000);

        $priceMonthly = (float) SystemSetting::getVal("{$moduleKey}_price_monthly", $defaultMonthly);
        $priceYearly  = (float) SystemSetting::getVal("{$moduleKey}_price_yearly", $defaultYearly);
        $amount = $billingCycle === 'yearly' ? $priceYearly : $priceMonthly;

        $tenant = Tenant::findOrFail($tenantId);

        // If the module price is set to 0, activate it directly for free!
        if ($amount <= 0) {
            $module = TenantModule::updateOrCreate(
                [
                    'tenant_id' => $tenantId,
                    'module_key' => $moduleKey,
                ],
                [
                    'status' => 'active',
                    'expires_at' => now()->addDays($durationDays),
                    'billing_cycle' => $billingCycle,
                    'amount' => 0,
                    'final_amount' => 0,
                    'payment_status' => 'paid',
                    'payment_ref' => 'FREE-' . $tenantId . '-' . time(),
                    'payment_data' => null,
                    'paid_at' => now(),
                ]
            );

            $modLabel = $moduleKey === 'inabsen' ? 'InAbsen' : ($moduleKey === 'inmarketplace' ? 'InMarketplace' : 'InWhatsApp');

            return response()->json([
                'message' => "Modul {$modLabel} berhasil diaktifkan secara gratis.",
                'free' => true,
                'module' => [
                    'key' => $module->module_key,
                    'status' => $module->status,
                    'expires_at' => $module->expires_at->format('d M Y'),
                    'is_active' => $module->isActive()
                ]
            ]);
        }

        // Price is > 0, generate Duitku payment link
        $merchantRef = 'MOD-' . $moduleKey . '-' . $tenantId . '-' . time();

        // Create or update module in pending status
        $module = TenantModule::updateOrCreate(
            [
                'tenant_id' => $tenantId,
                'module_key' => $moduleKey,
            ],
            [
                'status' => 'pending',
                'expires_at' => null,
                'billing_cycle' => $billingCycle,
                'amount' => $amount,
                'final_amount' => $amount,
                'payment_status' => 'unpaid',
                'payment_ref' => $merchantRef,
                'payment_data' => null,
                'paid_at' => null,
            ]
        );

        try {
            $settings = [
                'duitku_merchant_code' => SystemSetting::getVal('duitku_merchant_code'),
                'duitku_api_key'       => SystemSetting::getVal('duitku_api_key'),
                'duitku_sandbox'       => SystemSetting::getVal('duitku_sandbox'),
            ];

            $modName = $moduleKey === 'inabsen' ? 'InAbsen (Modul Absensi)' : ($moduleKey === 'inmarketplace' ? 'InMarketplace (E-Commerce)' : 'InWhatsApp Gateway');

            $duitkuRes = $duitku->createInvoice([
                'merchantOrderId' => $merchantRef,
                'paymentAmount'   => (int) $amount,
                'productDetails'  => "Langganan Modul {$modName} ({$billingCycle})",
                'email'           => $tenant->email,
                'phoneNumber'     => $tenant->phone ?? '',
                'paymentMethod'   => $request->input('payment_method') ?? '',
                'callbackUrl'     => url('/api/payment/duitku/callback'),
                'returnUrl'       => config('app.frontend_url', config('app.url')) . '/admin/modules',
            ], $settings);

            $module->update(['payment_data' => $duitkuRes]);

            return response()->json([
                'message' => 'Invoice pembayaran berhasil dibuat.',
                'free' => false,
                'checkout_url' => $duitkuRes['url'] ?? null,
                'merchant_ref' => $merchantRef,
                'module' => [
                    'key' => $module->module_key,
                    'status' => $module->status,
                    'is_active' => false
                ]
            ]);

        } catch (\Exception $e) {
            // Rollback status to inactive if invoice generation fails
            $module->update(['status' => 'inactive']);
            return response()->json([
                'message' => 'Gagal membuat link pembayaran Duitku: ' . $e->getMessage(),
            ], 500);
        }
    }

    /**
     * POST /api/admin/modules/{module_key}/deactivate
     * Deactivate/cancel subscription to a module.
     */
    public function deactivate(Request $request, $moduleKey)
    {
        $tenantId = $this->resolveTenantId($request);
        if (!$tenantId) {
            return response()->json(['message' => 'Tenant tidak ditemukan.'], 404);
        }

        $module = TenantModule::where('tenant_id', $tenantId)
            ->where('module_key', $moduleKey)
            ->first();

        if ($module) {
            $module->update([
                'status' => 'inactive'
            ]);
        }

        return response()->json([
            'message' => 'Modul berhasil dinonaktifkan.',
            'is_active' => false
        ]);
    }
}
