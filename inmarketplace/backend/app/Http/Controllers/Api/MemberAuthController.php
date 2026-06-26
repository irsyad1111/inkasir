<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Tenant;
use App\Models\Member;
use App\Models\OtpVerification;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class MemberAuthController extends Controller
{
    private int $expiryMinutes = 5;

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
     * POST /api/member/otp/send
     * Send WhatsApp OTP for buyer login/registration.
     */
    public function sendOtp(Request $request)
    {
        $slug = $request->query('tenant');
        if (!$slug) {
            return response()->json(['message' => 'Tenant slug required.'], 400);
        }

        $tenant = Tenant::where('slug', $slug)->where('status', 'active')->first();
        if (!$tenant) {
            return response()->json(['message' => 'Tenant not found.'], 404);
        }

        $request->validate([
            'phone' => ['required', 'regex:/^(\+62|62|08)[0-9]{7,13}$/'],
        ], [
            'phone.regex' => 'Format nomor WhatsApp tidak valid. Gunakan format 08xx atau 62xx.',
        ]);

        $phoneInput = $request->input('phone');
        $normalizedPhone = $this->normalizePhone($phoneInput);

        // Find or create member record under this tenant
        $member = Member::where('tenant_id', $tenant->id)
            ->where('phone', $normalizedPhone)
            ->first();

        if (!$member) {
            // Check if this phone number is registered globally or under another tenant,
            // but since Member phone is unique in migration, we search globally first.
            $existingMemberGlobal = Member::where('phone', $normalizedPhone)->first();
            if ($existingMemberGlobal) {
                // If it exists globally but tenant is different, let's create a new member code
                $member = Member::create([
                    'tenant_id' => $tenant->id,
                    'name' => 'Pelanggan ' . rand(100, 999),
                    'phone' => $normalizedPhone,
                    'member_code' => 'MBR' . strtoupper(Str::random(8)),
                    'is_active' => true,
                    'joined_at' => now(),
                ]);
            } else {
                $member = Member::create([
                    'tenant_id' => $tenant->id,
                    'name' => 'Pelanggan ' . rand(100, 999),
                    'phone' => $normalizedPhone,
                    'member_code' => 'MBR' . strtoupper(Str::random(8)),
                    'is_active' => true,
                    'joined_at' => now(),
                ]);
            }
        }

        // Invalidate previous OTPs
        OtpVerification::where('identifier', $normalizedPhone)
            ->where('purpose', 'member_login')
            ->where('is_used', false)
            ->update(['is_used' => true]);

        // Generate OTP
        $code = str_pad((string)random_int(0, 999999), 6, '0', STR_PAD_LEFT);

        OtpVerification::create([
            'identifier' => $normalizedPhone,
            'channel' => 'whatsapp',
            'code' => $code,
            'purpose' => 'member_login',
            'expires_at' => now()->addMinutes($this->expiryMinutes),
        ]);

        // Send OTP via InWhatsApp — using tenant's own WhatsApp integration config
        $tenantSettings = $tenant->settings;
        if (is_string($tenantSettings)) {
            $tenantSettings = json_decode($tenantSettings, true) ?? [];
        }
        $waConfig = is_array($tenantSettings) ? ($tenantSettings['whatsapp_integration'] ?? []) : [];

        $waEnabled        = !empty($waConfig['enabled']);
        $inwhatsappUrl    = env('INWHATSAPP_URL', 'http://localhost:5001');
        $inwhatsappApiKey = env('INWHATSAPP_API_KEY', 'inwhatsapp_secret');

        $appName = $tenant->name;
        $message = "🔐 *Kode OTP {$appName}*\n\nKode verifikasi login Anda: *{$code}*\n\n⏱️ Berlaku selama {$this->expiryMinutes} menit.\n\n_Jangan bagikan kode ini kepada siapapun._";

        if (!$waEnabled) {
            // WhatsApp not configured for this merchant — return OTP in dev mode only
            Log::warning("Tenant [{$tenant->slug}] WhatsApp integration not configured. OTP not sent via WhatsApp.");
            return response()->json([
                'success' => true,
                'message' => 'Kode OTP dikirim (WhatsApp belum dikonfigurasi merchant).',
                '_dev'    => config('app.debug') ? "Kode OTP: {$code}" : null,
                'wa_configured' => false,
            ]);
        }

        try {
            $response = Http::timeout(10)->withHeaders([
                'Authorization' => $inwhatsappApiKey,
            ])->post(rtrim($inwhatsappUrl, '/') . '/api/send?sessionId=' . $tenant->slug, [
                'number'  => $normalizedPhone,
                'message' => $message,
            ]);

            if ($response->successful()) {
                return response()->json([
                    'success' => true,
                    'message' => 'Kode OTP berhasil dikirim ke WhatsApp Anda.',
                    'wa_configured' => true,
                ]);
            }

            Log::warning("Tenant [{$tenant->slug}] InWhatsApp OTP failed: " . $response->body());

            // Non-fatal: return success with dev hint so buyer flow is not blocked
            return response()->json([
                'success' => true,
                'message' => 'Kode OTP dikirim (Peringatan: WhatsApp mungkin tidak terkirim).',
                '_dev'    => config('app.debug') ? "Kode OTP: {$code}" : null,
                'wa_configured' => true,
            ]);

        } catch (\Exception $e) {
            Log::error("Tenant [{$tenant->slug}] InWhatsApp exception: " . $e->getMessage());

            return response()->json([
                'success' => true,
                'message' => 'Kode OTP dikirim (WhatsApp offline).',
                '_dev'    => config('app.debug') ? "Kode OTP: {$code}" : null,
                'wa_configured' => true,
            ]);
        }

    }

    /**
     * POST /api/member/otp/verify
     * Verify WhatsApp OTP and login the member.
     */
    public function verifyOtp(Request $request)
    {
        $slug = $request->query('tenant');
        if (!$slug) {
            return response()->json(['message' => 'Tenant slug required.'], 400);
        }

        $tenant = Tenant::where('slug', $slug)->where('status', 'active')->first();
        if (!$tenant) {
            return response()->json(['message' => 'Tenant not found.'], 404);
        }

        $request->validate([
            'phone' => ['required', 'regex:/^(\+62|62|08)[0-9]{7,13}$/'],
            'code' => 'required|string|size:6',
        ]);

        $phoneInput = $request->input('phone');
        $normalizedPhone = $this->normalizePhone($phoneInput);
        $code = $request->input('code');

        $otp = OtpVerification::where('identifier', $normalizedPhone)
            ->where('purpose', 'member_login')
            ->where('is_used', false)
            ->latest()
            ->first();

        if (!$otp) {
            return response()->json(['message' => 'Kode OTP tidak ditemukan. Silakan minta ulang.'], 422);
        }

        if ($otp->isExpired()) {
            return response()->json(['message' => 'Kode OTP sudah kadaluarsa. Silakan minta baru.'], 422);
        }

        if ($otp->code !== $code) {
            return response()->json(['message' => 'Kode OTP tidak valid.'], 422);
        }

        $otp->update(['is_used' => true]);

        // Find member
        $member = Member::where('tenant_id', $tenant->id)
            ->where('phone', $normalizedPhone)
            ->firstOrFail();

        // Issue token
        $token = $member->createToken('storefront_member_token')->plainTextToken;

        return response()->json([
            'success' => true,
            'message' => 'Login berhasil.',
            'token' => $token,
            'member' => [
                'id' => $member->id,
                'name' => $member->name,
                'phone' => $member->phone,
                'member_code' => $member->member_code,
                'tier' => $member->tier,
                'total_points' => $member->total_points,
            ]
        ]);
    }

    /**
     * GET /api/member/me
     * Get currently logged-in member profile.
     */
    public function getMe(Request $request)
    {
        $member = $request->input('member');
        if (!$member) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        return response()->json([
            'success' => true,
            'member' => [
                'id' => $member->id,
                'name' => $member->name,
                'phone' => $member->phone,
                'member_code' => $member->member_code,
                'tier' => $member->tier,
                'total_points' => $member->total_points,
            ]
        ]);
    }
}


