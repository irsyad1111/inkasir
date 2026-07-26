<?php

namespace App\Http\Controllers\Api\Public;

use App\Http\Controllers\Controller;
use App\Services\OtpService;
use Illuminate\Http\Request;

class OtpController extends Controller
{
    public function __construct(private OtpService $otpService) {}

    /**
     * Cari user berdasarkan identifier (email atau nomor WhatsApp)
     */
    private function findUserByIdentifier(string $identifier, string $channel): ?\App\Models\User
    {
        $identifier = trim($identifier);

        if ($channel === 'email' || str_contains($identifier, '@')) {
            $email = strtolower($identifier);
            // Search in users table by email, or via tenant email
            $user = \App\Models\User::whereRaw('LOWER(email) = ?', [$email])->first();
            if (!$user) {
                $user = \App\Models\User::whereHas('tenant', function ($q) use ($email) {
                    $q->whereRaw('LOWER(email) = ?', [$email]);
                })->first();
            }
            return $user;
        }

        // WhatsApp / Phone channel
        $normalized = preg_replace('/\D/', '', $identifier);
        $phones = array_filter(array_unique([
            $identifier,
            $normalized,
            str_starts_with($normalized, '0') ? '62' . substr($normalized, 1) : null,
            str_starts_with($normalized, '62') ? '0' . substr($normalized, 2) : null,
            '+' . $normalized,
        ]));

        $user = \App\Models\User::whereIn('phone', $phones)->first();
        if (!$user) {
            $user = \App\Models\User::whereHas('tenant', function ($q) use ($phones) {
                $q->whereIn('phone', $phones);
            })->first();
        }

        return $user;
    }

    /**
     * POST /api/public/otp/send
     * Kirim kode OTP ke email atau WhatsApp.
     */
    public function send(Request $request)
    {
        $data = $request->validate([
            'identifier' => 'required|string|max:255',   // email or phone
            'channel'    => 'required|in:email,whatsapp',
            'purpose'    => 'nullable|in:registration,reset_password',
        ]);

        // Validate format based on channel
        if ($data['channel'] === 'email') {
            $request->validate([
                'identifier' => 'email',
            ]);
        } else {
            $request->validate([
                'identifier' => ['regex:/^(\+62|62|08)[0-9]{7,12}$/'],
            ], [
                'identifier.regex' => 'Format nomor WhatsApp tidak valid. Gunakan format 08xx atau 62xx.',
            ]);
        }

        $purpose = $data['purpose'] ?? 'registration';

        // Untuk reset_password, pastikan user terdaftar terlebih dahulu
        if ($purpose === 'reset_password') {
            $user = $this->findUserByIdentifier($data['identifier'], $data['channel']);
            if (!$user) {
                return response()->json([
                    'message' => 'Email atau nomor WhatsApp tidak terdaftar di sistem.'
                ], 404);
            }
        }

        $result = $this->otpService->send(
            $data['identifier'],
            $data['channel'],
            $purpose
        );

        if (!$result['success']) {
            return response()->json(['message' => $result['message']], 429);
        }

        $response = ['message' => $result['message']];
        // Only expose dev OTP in debug mode
        if (config('app.debug') && isset($result['_dev'])) {
            $response['_dev'] = $result['_dev'];
        }

        return response()->json($response);
    }

    /**
     * POST /api/public/otp/verify
     * Verifikasi kode OTP sebelum melanjutkan pendaftaran.
     */
    public function verify(Request $request)
    {
        $data = $request->validate([
            'identifier' => 'required|string|max:255',
            'channel'    => 'required|in:email,whatsapp',
            'code'       => 'required|string|size:6',
            'purpose'    => 'nullable|in:registration,reset_password',
        ]);

        $result = $this->otpService->verify(
            $data['identifier'],
            $data['channel'],
            $data['code'],
            $data['purpose'] ?? 'registration'
        );

        $status = $result['success'] ? 200 : 422;
        return response()->json(['message' => $result['message'], 'verified' => $result['success']], $status);
    }

    /**
     * POST /api/public/reset-password
     * Reset password dengan memverifikasi kode OTP.
     */
    public function resetPassword(Request $request)
    {
        $data = $request->validate([
            'identifier' => 'required|string|max:255',
            'channel'    => 'required|in:email,whatsapp',
            'code'       => 'required|string|size:6',
            'password'   => 'required|string|min:8|confirmed',
        ]);

        // Verifikasi OTP untuk tujuan reset_password
        $result = $this->otpService->verify(
            $data['identifier'],
            $data['channel'],
            $data['code'],
            'reset_password'
        );

        if (!$result['success']) {
            return response()->json(['message' => $result['message']], 422);
        }

        // Cari user berdasarkan email atau nomor telepon (termasuk tenant relationship)
        $user = $this->findUserByIdentifier($data['identifier'], $data['channel']);

        if (!$user) {
            return response()->json(['message' => 'Pengguna dengan email atau nomor WhatsApp tersebut tidak ditemukan.'], 404);
        }

        // Update password
        $user->password = \Illuminate\Support\Facades\Hash::make($data['password']);
        $user->save();

        return response()->json(['message' => 'Password Anda berhasil diperbarui. Silakan login kembali dengan password baru Anda.']);
    }
}
