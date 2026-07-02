<?php

namespace App\Http\Controllers\Api\Public;

use App\Http\Controllers\Controller;
use App\Services\OtpService;
use Illuminate\Http\Request;

class OtpController extends Controller
{
    public function __construct(private OtpService $otpService) {}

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

        $result = $this->otpService->send(
            $data['identifier'],
            $data['channel'],
            $data['purpose'] ?? 'registration'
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

        // Cari user berdasarkan email atau nomor telepon
        $user = \App\Models\User::where('email', $data['identifier'])
            ->orWhere('phone', $data['identifier'])
            ->first();

        if (!$user) {
            return response()->json(['message' => 'Pengguna dengan email atau nomor WhatsApp tersebut tidak ditemukan.'], 404);
        }

        // Update password
        $user->password = \Illuminate\Support\Facades\Hash::make($data['password']);
        $user->save();

        return response()->json(['message' => 'Password Anda berhasil diperbarui. Silakan login kembali dengan password baru Anda.']);
    }
}
