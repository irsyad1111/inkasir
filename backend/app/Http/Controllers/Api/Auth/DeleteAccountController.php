<?php

namespace App\Http\Controllers\Api\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;

class DeleteAccountController extends Controller
{
    /**
     * Submit a delete account request.
     * This endpoint is public (no auth token needed) — user provides email + password to verify identity.
     */
    public function requestDeletion(Request $request)
    {
        $request->validate([
            'email'    => 'required|email',
            'password' => 'required|string',
            'reason'   => 'nullable|string|max:500',
        ]);

        $user = User::where('email', $request->email)->first();

        if (!$user || !Hash::check($request->password, $user->password)) {
            return response()->json([
                'success' => false,
                'message' => 'Email atau password tidak sesuai. Silakan periksa kembali.',
            ], 401);
        }

        // Log the deletion request
        Log::channel('daily')->info('Delete Account Request Submitted', [
            'user_id'   => $user->id,
            'email'     => $user->email,
            'name'      => $user->name,
            'tenant_id' => $user->tenant_id,
            'reason'    => $request->reason ?? 'Tidak ada alasan',
            'ip'        => $request->ip(),
            'timestamp' => now()->toDateTimeString(),
        ]);

        // Mark user status as 'pending_deletion' so super admin can review/action
        $user->update(['status' => 'pending_deletion']);

        // Revoke all tokens so the user is immediately logged out
        $user->tokens()->delete();

        return response()->json([
            'success' => true,
            'message' => 'Permintaan penghapusan akun Anda telah diterima. Tim kami akan memproses penghapusan data dalam 7-14 hari kerja sesuai kebijakan privasi kami. Anda akan menerima konfirmasi melalui email.',
        ]);
    }
}
