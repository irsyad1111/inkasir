<?php

namespace App\Console\Commands;

use App\Models\TenantSubscription;
use App\Models\SystemSetting;
use App\Mail\SubscriptionReminderMail;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

class SendSubscriptionReminders extends Command
{
    protected $signature = 'app:send-subscription-reminders';
    protected $description = 'Send subscription expiry reminders to tenants via WhatsApp and Email';

    public function handle()
    {
        $this->info('Starting subscription expiry reminders check...');

        $daysSetting = SystemSetting::getVal('subscription_reminder_days', '7,3,1');
        $daysArray = array_filter(array_map('trim', explode(',', $daysSetting)));
        $appName = SystemSetting::getVal('app_name') ?? env('APP_NAME', 'InKasir');

        foreach ($daysArray as $days) {
            $days = (int) $days;
            if ($days < 0) continue;

            $targetDate = now()->addDays($days)->toDateString();
            $this->info("Checking subscriptions expiring on: {$targetDate} ({$days} days remaining)...");

            $subscriptions = TenantSubscription::where('status', 'active')
                ->whereDate('end_date', $targetDate)
                ->get();

            $this->info("Found {$subscriptions->count()} subscriptions.");

            foreach ($subscriptions as $sub) {
                $tenant = $sub->tenant;
                if (!$tenant) continue;

                $owner = $tenant->users()->first();
                $ownerName = $owner ? $owner->name : $tenant->name;
                $planName = $sub->plan ? $sub->plan->name : 'Premium';
                $endDateStr = \Carbon\Carbon::parse($sub->end_date)->format('d F Y');
                $appUrl = config('app.frontend_url', config('app.url')) . '/settings/billing';

                // 1. Send WhatsApp Notification
                if (!empty($tenant->phone)) {
                    $inwhatsappUrl = SystemSetting::getVal('inwhatsapp_url') ?? env('INWHATSAPP_URL', 'http://localhost:5001');
                    $inwhatsappApiKey = SystemSetting::getVal('inwhatsapp_api_key') ?? env('INWHATSAPP_API_KEY', 'inwhatsapp_secret');
                    
                    if (!empty($inwhatsappUrl)) {
                        $phone = preg_replace('/[^0-9]/', '', $tenant->phone);
                        if (str_starts_with($phone, '0')) {
                            $phone = '62' . substr($phone, 1);
                        } elseif (str_starts_with($phone, '8')) {
                            $phone = '62' . $phone;
                        }

                        $waTemplate = SystemSetting::getVal('wa_template_subscription_reminder');
                        $waMessage = SystemSetting::parseTemplate($waTemplate, [
                            'app_name' => $appName,
                            'owner_name' => $ownerName,
                            'store_name' => $tenant->name,
                            'plan_name' => $planName,
                            'days_remaining' => (string) $days,
                            'expiry_date' => $endDateStr,
                            'app_url' => $appUrl,
                        ]);

                        try {
                            $response = Http::withHeaders([
                                'Authorization' => $inwhatsappApiKey,
                            ])->post(rtrim($inwhatsappUrl, '/') . '/api/send', [
                                'number'  => $phone,
                                'message' => $waMessage,
                            ]);

                            if ($response->successful()) {
                                $this->info("WhatsApp reminder sent via InWhatsApp to {$phone} for {$tenant->name}.");
                            } else {
                                Log::warning("InWhatsApp reminder WA failed for {$tenant->name}: " . $response->body());
                            }
                        } catch (\Exception $e) {
                            Log::error("InWhatsApp reminder exception for {$tenant->name}: " . $e->getMessage());
                        }
                    }
                }

                // 2. Send Email Notification
                if (!empty($tenant->email)) {
                    try {
                        Mail::to($tenant->email)->send(new SubscriptionReminderMail($sub, $days));
                        $this->info("Email reminder sent to {$tenant->email} for {$tenant->name}.");
                    } catch (\Exception $e) {
                        Log::error("Failed to send subscription reminder email to {$tenant->email}: " . $e->getMessage());
                    }
                }
            }
        }

        $this->info('Finished subscription reminders check.');
    }
}
