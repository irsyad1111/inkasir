<?php

namespace App\Services;

use App\Mail\OtpMail;
use App\Models\OtpVerification;
use App\Models\SystemSetting;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

class OtpService
{
    private int $expiryMinutes = 5;
    private int $maxAttempts   = 3;

    /**
     * Generate a 6-digit OTP code.
     */
    private function generateCode(): string
    {
        return str_pad(random_int(0, 999999), 6, '0', STR_PAD_LEFT);
    }

    /**
     * Normalize phone number to international format (62xxx).
     */
    private function normalizePhone(string $phone): string
    {
        $phone = preg_replace('/\D/', '', $phone);
        if (str_starts_with($phone, '0')) {
            $phone = '62' . substr($phone, 1);
        } elseif (!str_starts_with($phone, '62')) {
            $phone = '62' . $phone;
        }
        return $phone;
    }

    /**
     * Check rate limit: max 3 OTPs per identifier per 15 minutes.
     */
    public function isRateLimited(string $identifier, string $channel): bool
    {
        $count = OtpVerification::where('identifier', $identifier)
            ->where('channel', $channel)
            ->where('created_at', '>=', now()->subMinutes(15))
            ->count();
        return $count >= $this->maxAttempts;
    }

    /**
     * Invalidate previous unused OTPs for this identifier + channel.
     */
    private function invalidatePrevious(string $identifier, string $channel, string $purpose): void
    {
        OtpVerification::where('identifier', $identifier)
            ->where('channel', $channel)
            ->where('purpose', $purpose)
            ->where('is_used', false)
            ->update(['is_used' => true]);
    }

    /**
     * Send OTP via selected channel.
     */
    public function send(string $identifier, string $channel, string $purpose = 'registration'): array
    {
        if ($this->isRateLimited($identifier, $channel) && !config('app.debug')) {
            return ['success' => false, 'message' => 'Terlalu banyak permintaan OTP. Coba lagi dalam 15 menit.'];
        }

        $this->invalidatePrevious($identifier, $channel, $purpose);
        $code = $this->generateCode();

        OtpVerification::create([
            'identifier' => $identifier,
            'channel'    => $channel,
            'code'       => $code,
            'purpose'    => $purpose,
            'expires_at' => now()->addMinutes($this->expiryMinutes),
        ]);

        $appName = SystemSetting::getVal('app_name') ?? env('APP_NAME', 'InKasir');

        if ($channel === 'email') {
            return $this->sendEmail($identifier, $code, $appName);
        } else {
            return $this->sendWhatsApp($identifier, $code, $appName);
        }
    }

    /**
     * Send OTP via Email using Laravel Mail.
     */
    private function sendEmail(string $email, string $code, string $appName): array
    {
        $host = config('mail.mailers.otp.host', config('mail.mailers.smtp.host', env('MAIL_HOST', 'mailpit')));
        $port = config('mail.mailers.otp.port', config('mail.mailers.smtp.port', env('MAIL_PORT', 1025)));
        $connectionReachable = false;

        if ($host && $port) {
            try {
                $connection = @fsockopen($host, $port, $errno, $errstr, 1.5);
                if ($connection) {
                    fclose($connection);
                    $connectionReachable = true;
                }
            } catch (\Exception $e) {
                $connectionReachable = false;
            }
        }

        if (!$connectionReachable) {
            Log::warning("SMTP server {$host}:{$port} is not reachable.");
            if (config('app.debug')) {
                return [
                    'success' => true,
                    'message' => "Kode OTP telah dikirim ke email {$email} (Dev Mode).",
                    '_dev'    => "DEV MODE — OTP: {$code}",
                ];
            }
            return [
                'success' => false,
                'message' => 'Layanan email sedang tidak dapat dihubungi. Silakan gunakan metode WhatsApp atau hubungi admin.'
            ];
        }

        try {
            Mail::mailer('otp')->to($email)->send(new OtpMail($code, $appName, (string) $this->expiryMinutes));
            return ['success' => true, 'message' => "Kode OTP telah dikirim ke email {$email}."];
        } catch (\Exception $e) {
            Log::error('OTP Email failed: ' . $e->getMessage());
            if (config('app.debug')) {
                return [
                    'success' => true,
                    'message' => "Gagal mengirim via SMTP, menggunakan Dev Mode untuk email {$email}.",
                    '_dev'    => "DEV MODE — OTP: {$code}",
                ];
            }
            return ['success' => false, 'message' => 'Gagal mengirim OTP via email. Periksa konfigurasi email.'];
        }
    }

    private function sendWhatsApp(string $phone, string $code, string $appName): array
    {
        $normalizedPhone = $this->normalizePhone($phone);
        $gateway = SystemSetting::getVal('whatsapp_gateway', 'inwhatsapp');

        try {
            $whatsappService = app(\App\Services\WhatsappService::class);
            
            if ($gateway === 'meta') {
                // Gunakan template autentikasi resmi dari Meta (default nama template: 'otp', bahasa: 'id')
                $templateName = SystemSetting::getVal('meta_wa_template_otp_name', 'otp');
                $langCode = SystemSetting::getVal('meta_wa_template_otp_lang', 'id');
                
                $sent = $whatsappService->sendMetaTemplate(
                    $normalizedPhone,
                    $templateName,
                    $langCode,
                    [$code, (string) $this->expiryMinutes], // Parameter Body {{1}} (OTP) dan {{2}} (Masa Berlaku)
                    [$code]  // Parameter Tombol Copy Code (jika ada)
                );

                if (!$sent && $whatsappService->getLastError() && (str_contains($whatsappService->getLastError(), '132000') || str_contains(strtolower($whatsappService->getLastError()), 'parameter'))) {
                    // Jika gagal karena parameter tidak cocok, coba kirim tanpa parameter tombol (hanya body)
                    $sent = $whatsappService->sendMetaTemplate(
                        $normalizedPhone,
                        $templateName,
                        $langCode,
                        [$code, (string) $this->expiryMinutes], // Hanya Parameter Body {{1}} dan {{2}}
                        []       // Tanpa Parameter Tombol
                    );
                }
            } else {
                $template = SystemSetting::getVal('wa_template_otp', "🔐 *Kode OTP {app_name}*\n\nKode verifikasi Anda: *{otp_code}*\n\n⏱️ Berlaku selama {expiry_minutes} menit.\n\n_Jangan bagikan kode ini kepada siapapun._");
                $message = SystemSetting::parseTemplate($template, [
                    'app_name' => $appName,
                    'otp_code' => $code,
                    'expiry_minutes' => (string) $this->expiryMinutes,
                ]);

                $sent = $whatsappService->sendMessage(
                    $normalizedPhone,
                    $message,
                    'text',
                    null,
                    'superadmin'
                );
            }

            if ($sent) {
                return ['success' => true, 'message' => "Kode OTP telah dikirim ke WhatsApp {$phone}."];
            }

            $errorMsg = $whatsappService->getLastError() ?: 'Periksa konfigurasi gateway WhatsApp.';
            return ['success' => false, 'message' => 'Gagal mengirim OTP via WhatsApp: ' . $errorMsg];
        } catch (\Exception $e) {
            Log::error('WhatsappService OTP exception: ' . $e->getMessage());
            return ['success' => false, 'message' => 'Gagal menghubungi layanan WhatsApp.'];
        }
    }

    /**
     * Verify OTP code.
     */
    public function verify(string $identifier, string $channel, string $code, string $purpose = 'registration'): array
    {
        $otp = OtpVerification::where('identifier', $identifier)
            ->where('channel', $channel)
            ->where('purpose', $purpose)
            ->where('is_used', false)
            ->latest()
            ->first();

        if (!$otp) {
            return ['success' => false, 'message' => 'Kode OTP tidak ditemukan. Silakan minta ulang.'];
        }

        if ($otp->isExpired()) {
            return ['success' => false, 'message' => 'Kode OTP sudah kadaluarsa. Silakan minta kode baru.'];
        }

        if ($otp->code !== $code) {
            return ['success' => false, 'message' => 'Kode OTP tidak valid. Periksa kembali kode yang dikirimkan.'];
        }

        $otp->update(['is_used' => true]);
        return ['success' => true, 'message' => 'OTP berhasil diverifikasi.'];
    }
}
