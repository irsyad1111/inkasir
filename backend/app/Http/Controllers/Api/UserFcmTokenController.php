<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;

class UserFcmTokenController extends Controller
{
    /**
     * POST /api/user/fcm-token
     */
    public function updateFcmToken(Request $request)
    {
        $data = $request->validate([
            'fcm_token' => 'required|string',
        ]);

        $user = $request->user();
        $user->update([
            'fcm_token' => $data['fcm_token'],
        ]);

        return response()->json([
            'message' => 'Token FCM berhasil diperbarui.',
            'user'    => [
                'id'        => $user->id,
                'name'      => $user->name,
                'fcm_token' => $user->fcm_token,
            ]
        ]);
    }
}
