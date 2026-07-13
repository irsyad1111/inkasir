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

        // Auto-expire pending module activation requests older than 24 hours
        \App\Models\TenantModule::where('tenant_id', $tenantId)
            ->where('status', 'pending')
            ->where('created_at', '<', now()->subHours(24))
            ->update([
                'status' => 'cancelled',
            ]);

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
                'qr_string' => ($inwhatsappModule && $inwhatsappModule->status === 'pending') 
                    ? ($inwhatsappModule->payment_data['raw_result']['qrString']
                        ?? $inwhatsappModule->payment_data['raw_result']['qrstring']
                        ?? $inwhatsappModule->payment_data['raw_result']['qrCode']
                        ?? $inwhatsappModule->payment_data['raw_result']['qrcode']
                        ?? null)
                    : null,
                'va_number' => ($inwhatsappModule && $inwhatsappModule->status === 'pending') 
                    ? ($inwhatsappModule->payment_data['raw_result']['vaNumber']
                        ?? $inwhatsappModule->payment_data['raw_result']['vanumber']
                        ?? null)
                    : null,
                'payment_method' => ($inwhatsappModule && $inwhatsappModule->status === 'pending') 
                    ? ($inwhatsappModule->payment_data['raw_result']['paymentMethod']
                        ?? $inwhatsappModule->payment_data['paymentMethod']
                        ?? null)
                    : null,
                'amount' => $inwhatsappModule ? $inwhatsappModule->amount : null,
                'merchant_ref' => $inwhatsappModule ? $inwhatsappModule->payment_ref : null,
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
                'qr_string' => ($inabsenModule && $inabsenModule->status === 'pending') 
                    ? ($inabsenModule->payment_data['raw_result']['qrString']
                        ?? $inabsenModule->payment_data['raw_result']['qrstring']
                        ?? $inabsenModule->payment_data['raw_result']['qrCode']
                        ?? $inabsenModule->payment_data['raw_result']['qrcode']
                        ?? null)
                    : null,
                'va_number' => ($inabsenModule && $inabsenModule->status === 'pending') 
                    ? ($inabsenModule->payment_data['raw_result']['vaNumber']
                        ?? $inabsenModule->payment_data['raw_result']['vanumber']
                        ?? null)
                    : null,
                'payment_method' => ($inabsenModule && $inabsenModule->status === 'pending') 
                    ? ($inabsenModule->payment_data['raw_result']['paymentMethod']
                        ?? $inabsenModule->payment_data['paymentMethod']
                        ?? null)
                    : null,
                'amount' => $inabsenModule ? $inabsenModule->amount : null,
                'merchant_ref' => $inabsenModule ? $inabsenModule->payment_ref : null,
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

        if (!in_array($moduleKey, ['inwhatsapp', 'inabsen'])) {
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
                'created_at' => now(), // Reset creation time to now so auto-expiry starts fresh 24 hours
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

        $requestedMethod = $request->input('payment_gateway') ?? $request->input('payment_method');
        $isGeneric = empty($requestedMethod) || in_array($requestedMethod, ['tripay', 'duitku', 'midtrans']);
        $modName = $moduleKey === 'inabsen' ? 'InAbsen (Modul Absensi)' : ($moduleKey === 'inmarketplace' ? 'InMarketplace (E-Commerce)' : 'InWhatsApp Gateway');

        try {
            $checkoutUrl = null;
            $qrString = null;
            $vaNumber = null;
            $payMethod = null;

            if ($isGeneric) {
                $checkoutUrl = config('app.frontend_url') . "/payment/choose?ref={$merchantRef}&email=" . urlencode($tenant->email);
            } else {
                $gateway = SystemSetting::resolveActiveGateway($requestedMethod);
                if ($gateway === 'midtrans') {
                    $midtrans = app(\App\Services\MidtransService::class);
                    $midtransRes = $midtrans->createInvoice([
                        'merchantOrderId' => $merchantRef,
                        'paymentAmount'   => (int) $amount,
                        'productDetails'  => "Langganan Modul {$modName} ({$billingCycle})",
                        'email'           => $tenant->email,
                        'phoneNumber'     => $tenant->phone ?? '',
                        'customerName'    => $tenant->name,
                    ]);
                    $module->update(['payment_data' => $midtransRes]);
                    $checkoutUrl = $midtransRes['url'] ?? null;
                } elseif ($gateway === 'tripay') {
                    $tripay = app(\App\Services\TripayService::class);
                    $tripayMethod = 'QRIS';
                    if ($requestedMethod && str_starts_with($requestedMethod, 'tripay_')) {
                        $tripayMethod = substr($requestedMethod, 7);
                    }
                    $tripayRes = $tripay->createInvoice([
                        'merchantOrderId' => $merchantRef,
                        'paymentAmount'   => (int) $amount,
                        'productDetails'  => "Langganan Modul {$modName} ({$billingCycle})",
                        'email'           => $tenant->email,
                        'phoneNumber'     => $tenant->phone ?? '',
                        'customerName'    => $tenant->name,
                        'paymentMethod'   => $tripayMethod,
                        'callbackUrl'     => url('/api/payment/tripay/callback'),
                        'returnUrl'       => $this->getFrontendUrl($request) . '/admin/modules',
                    ]);
                    $module->update(['payment_data' => $tripayRes]);
                    $checkoutUrl = $tripayRes['url'] ?? null;
                } elseif ($gateway === 'duitku') {
                    $settings = [
                        'duitku_merchant_code' => SystemSetting::getVal('duitku_merchant_code'),
                        'duitku_api_key'       => SystemSetting::getVal('duitku_api_key'),
                        'duitku_sandbox'       => SystemSetting::getVal('duitku_sandbox'),
                    ];

                    $duitkuRes = $duitku->createInvoice([
                        'merchantOrderId' => $merchantRef,
                        'paymentAmount'   => (int) $amount,
                        'productDetails'  => "Langganan Modul {$modName} ({$billingCycle})",
                        'email'           => $tenant->email,
                        'phoneNumber'     => $tenant->phone ?? '',
                        'paymentMethod'   => $requestedMethod,
                        'callbackUrl'     => url('/api/payment/duitku/callback'),
                        'returnUrl'       => $this->getFrontendUrl($request) . '/admin/modules',
                    ], $settings);

                    $module->update(['payment_data' => $duitkuRes]);

                    $checkoutUrl = $duitkuRes['url'] ?? null;
                    $qrString = $duitkuRes['raw_result']['qrString']
                        ?? $duitkuRes['raw_result']['qrstring']
                        ?? $duitkuRes['raw_result']['qrCode']
                        ?? $duitkuRes['raw_result']['qrcode']
                        ?? null;
                    $vaNumber = $duitkuRes['raw_result']['vaNumber']
                        ?? $duitkuRes['raw_result']['vanumber']
                        ?? null;
                    $payMethod = $duitkuRes['raw_result']['paymentMethod']
                        ?? $requestedMethod
                        ?? null;
                } else {
                    // Manual Transfer
                    $checkoutUrl = config('app.frontend_url') . "/payment/manual?ref={$merchantRef}";
                }
            }

            if ($checkoutUrl) {
                $paymentData = is_array($module->payment_data) ? $module->payment_data : [];
                $paymentData['url'] = $checkoutUrl;
                $module->update(['payment_data' => $paymentData]);
            }

            return response()->json([
                'message' => 'Invoice pembayaran berhasil dibuat.',
                'free' => false,
                'checkout_url' => $checkoutUrl,
                'qr_string' => $qrString,
                'va_number' => $vaNumber,
                'payment_method' => $payMethod,
                'amount' => (int) $amount,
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
                'message' => 'Gagal membuat link pembayaran: ' . $e->getMessage(),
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
