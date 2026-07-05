<?php

// Bootstrap Laravel
require __DIR__ . '/vendor/autoload.php';
$app = require_once __DIR__ . '/bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

use Illuminate\Support\Facades\Validator;
use App\Http\Controllers\Api\SuperAdmin\SystemSettingsController;

$controller = new SystemSettingsController();
$ref = new ReflectionMethod($controller, 'getDefaults');
$ref->setAccessible(true);
$defaults = $ref->invoke($controller);

// Simulated request data when saving Meta gateway
$payload = array_merge($defaults, [
    'whatsapp_gateway' => 'meta',
    'meta_whatsapp_token' => 'EAAGtesttoken',
    'meta_whatsapp_phone_number_id' => '1234567890',
    'meta_whatsapp_waba_id' => '0987654321',
]);

// Validation rules from SystemSettingsController
$rules = [
    'app_name'                       => 'required|string|max:100',
    'app_version'                    => 'nullable|string|max:50',
    'superadmin_email'               => 'nullable|email|max:100',
    'currency_symbol'                => 'nullable|string|max:10',
    'digiflazz_username'             => 'nullable|string|max:100',
    'digiflazz_api_key'              => 'nullable|string|max:200',
    'duitku_merchant_code'           => 'nullable|string|max:100',
    'duitku_api_key'                 => 'nullable|string|max:200',
    'duitku_sandbox'                 => 'nullable|string|in:0,1',
    'firebase_credentials'           => 'nullable|string',
    'sales_system_enabled'           => 'nullable|string|in:0,1',
    'sales_default_commission_type'  => 'nullable|string|in:percentage,fixed,flat',
    'sales_default_commission_value' => 'nullable|numeric|min:0',
    'help_content'                   => 'nullable|string',
    'privacy_policy_content'         => 'nullable|string',
    'about_us_content'               => 'nullable|string',
    'contact_us_content'             => 'nullable|string',
    'tips_hari_ini_enabled'          => 'nullable|string|in:0,1',
    'tips_hari_ini_text'             => 'nullable|string',
    'home_popup_enabled'             => 'nullable|string|in:0,1',
    'inwhatsapp_url'                 => 'nullable|string|max:255',
    'inwhatsapp_api_key'             => 'nullable|string|max:255',
    'whatsapp_gateway'               => 'required|string|in:inwhatsapp,meta',
    'meta_whatsapp_token'            => 'nullable|string',
    'meta_whatsapp_phone_number_id'  => 'nullable|string|max:100',
    'meta_whatsapp_waba_id'          => 'nullable|string|max:100',
    'inwhatsapp_price_monthly'       => 'nullable|numeric|min:0',
    'inwhatsapp_price_yearly'        => 'nullable|numeric|min:0',
    'inabsen_price_monthly'          => 'nullable|numeric|min:0',
    'inabsen_price_yearly'           => 'nullable|numeric|min:0',
    'inmarketplace_price_monthly'    => 'nullable|numeric|min:0',
    'inmarketplace_price_yearly'     => 'nullable|numeric|min:0',
    'inmarketplace_url'              => 'nullable|string|max:255',
    'tutorial_inwhatsapp_url'        => 'nullable|string|max:255',
    'tutorial_duitku_url'            => 'nullable|url|max:255',
    
    // Notification Template Validations
    'wa_template_otp'                 => 'nullable|string',
    'wa_template_billing'             => 'nullable|string',
    'wa_template_billing_fallback'    => 'nullable|string',
    'wa_template_payment_success'     => 'nullable|string',
    'email_subject_otp'               => 'nullable|string|max:200',
    'email_template_otp'              => 'nullable|string',
    'email_subject_payment_success'   => 'nullable|string|max:200',
    'email_template_payment_success'  => 'nullable|string',

    // Subscription Reminder validations
    'subscription_reminder_days'           => 'nullable|string|max:100',
    'wa_template_subscription_reminder'    => 'nullable|string',
    'email_subject_subscription_reminder'  => 'nullable|string|max:200',
    'email_template_subscription_reminder' => 'nullable|string',

    // CS Support Contacts
    'support_whatsapp'                     => 'nullable|string|max:50',
    'support_email'                        => 'nullable|string|max:100',

    // Version & Release Management
    'web_version'                          => 'nullable|string|max:50',
    'web_release_notes'                    => 'nullable|string',
    'app_release_notes'                    => 'nullable|string',

    // Mobile Force Update
    'mobile_app_version'                   => 'nullable|string|max:50',
    'mobile_force_update'                  => 'nullable|string|in:0,1',
    'mobile_playstore_url'                 => 'nullable|url|max:500',

    // Global PPOB switch
    'ppob_enabled'                         => 'nullable|string|in:0,1',
];

$validator = Validator::make($payload, $rules);

if ($validator->fails()) {
    echo "VALIDATION FAILED:\n";
    print_r($validator->errors()->all());
} else {
    echo "VALIDATION PASSED SUCCESSFULLY! ✅\n";
}
