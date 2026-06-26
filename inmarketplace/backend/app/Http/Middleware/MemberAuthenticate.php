<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use App\Models\Member;
use Laravel\Sanctum\PersonalAccessToken;

class MemberAuthenticate
{
    /**
     * Handle an incoming request.
     */
    public function handle(Request $request, Closure $next)
    {
        $token = $request->header('X-Member-Token') ?? $request->bearerToken();
        
        if (!$token) {
            return response()->json([
                'success' => false,
                'code' => 'BUYER_UNAUTHENTICATED',
                'message' => 'Silakan verifikasi nomor WhatsApp Anda terlebih dahulu.'
            ], 401);
        }

        // Parse token if it has sanctum's pipe format (id|token)
        $tokenString = $token;
        if (str_contains($token, '|')) {
            $parts = explode('|', $token, 2);
            $tokenString = $parts[1];
        }

        // Search token model
        $tokenModel = PersonalAccessToken::findToken($tokenString);
        if ($tokenModel && $tokenModel->tokenable_type === Member::class) {
            $member = $tokenModel->tokenable;
            if ($member && $member->is_active) {
                // Merge the authenticated member into the request object
                $request->merge(['member' => $member]);
                return $next($request);
            }
        }

        return response()->json([
            'success' => false,
            'code' => 'BUYER_UNAUTHENTICATED',
            'message' => 'Sesi verifikasi Anda telah berakhir. Silakan login kembali.'
        ], 401);
    }
}
