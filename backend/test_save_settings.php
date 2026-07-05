<?php

// Bootstrap Laravel
require __DIR__ . '/vendor/autoload.php';
$app = require_once __DIR__ . '/bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

use App\Models\User;
use App\Models\SystemSetting;
use Illuminate\Http\Request;
use App\Http\Controllers\Api\SuperAdmin\SystemSettingsController;

$superAdmin = User::where('email', 'superadmin@pos-system.id')->first();
if (!$superAdmin) {
    echo "Super admin not found!\n";
    exit(1);
}

// Log in as super admin
Auth::login($superAdmin);

// Set up PUT request data
$data = [
    'app_name'                       => 'InKasir Test',
    'app_version'                    => 'v1.0.0',
    'superadmin_email'               => 'admin@inkasir.com',
    'currency_symbol'                => 'Rp',
    'digiflazz_username'             => '',
    'digiflazz_api_key'              => '',
    'duitku_merchant_code'           => '',
    'duitku_api_key'                 => '',
    'duitku_sandbox'                 => '1',
    'firebase_credentials'           => '',
    'sales_system_enabled'           => '1',
    'sales_default_commission_type'  => 'percentage',
    'sales_default_commission_value' => '10',
    'help_content'                   => 'Help text',
    'privacy_policy_content'         => 'Privacy text',
    'about_us_content'               => 'About us text',
    'contact_us_content'             => 'Contact us text',
    'tips_hari_ini_enabled'          => '1',
    'tips_hari_ini_text'             => 'Tips text',
    'home_popup_enabled'             => '0',
    'inwhatsapp_url'                 => 'http://localhost:5001',
    'inwhatsapp_api_key'             => 'inwhatsapp_secret',
    'whatsapp_gateway'               => 'meta',
    'meta_whatsapp_token'            => 'EAAG_test_token_token',
    'meta_whatsapp_phone_number_id'  => '1234567890',
    'meta_whatsapp_waba_id'          => '0987654321',
    'inwhatsapp_price_monthly'       => 35000,
    'inwhatsapp_price_yearly'        => 350000,
    'inabsen_price_monthly'          => 20000,
    'inabsen_price_yearly'           => 200000,
    'inmarketplace_price_monthly'    => 50000,
    'inmarketplace_price_yearly'     => 500000,
    'inmarketplace_url'              => 'http://localhost:5002',
    'tutorial_inwhatsapp_url'        => 'http://localhost:5001/qr',
    'tutorial_duitku_url'            => 'https://www.duitku.com',
    'subscription_reminder_days'     => '7,3,1',
    'wa_template_otp'                => 'OTP template',
    'wa_template_billing'            => 'Billing template',
    'wa_template_billing_fallback'   => 'Billing fallback',
    'wa_template_payment_success'    => 'Success template',
    'email_subject_otp'              => 'OTP Subject',
    'email_template_otp'             => 'OTP Email',
    'email_subject_payment_success'  => 'Success Subject',
    'email_template_payment_success' => 'Success Email',
    'subscription_reminder_days'     => '7,3,1',
    'wa_template_subscription_reminder' => 'Reminder template',
    'email_subject_subscription_reminder' => 'Reminder Subject',
    'email_template_subscription_reminder' => 'Reminder Email',
    'support_whatsapp'               => '6281234567890',
    'support_email'                  => 'support@inkasir.com',
    'web_version'                    => 'v1.0.0',
    'web_release_notes'              => 'Release notes',
    'app_release_notes'              => 'App release notes',
    'mobile_app_version'             => '1.0.0',
    'mobile_force_update'            => '0',
    'mobile_playstore_url'           => 'https://play.google.com/store/apps/details?id=com.inkasir',
    'ppob_enabled'                   => '1',
];

$request = Request::create('/api/super-admin/system-settings', 'PUT', $data);

// Resolve controller
$controller = $app->make(SystemSettingsController::class);

try {
    $response = $controller->update($request);
    echo "STATUS CODE: " . $response->getStatusCode() . "\n";
    echo "RESPONSE BODY: " . $response->getContent() . "\n";
    
    // Verify in database
    echo "SAVED GATEWAY: " . SystemSetting::getVal('whatsapp_gateway', 'NOT SET') . "\n";
} catch (\Illuminate\Validation\ValidationException $e) {
    echo "VALIDATION FAILED:\n";
    print_r($e->errors());
} catch (\Exception $e) {
    echo "ERROR: " . $e->getMessage() . "\n";
}
