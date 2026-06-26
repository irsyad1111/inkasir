<?php

namespace App\Http\Controllers\Api\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\AppNotification;
use App\Services\FirebaseService;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    protected FirebaseService $firebase;

    public function __construct(FirebaseService $firebase)
    {
        $this->firebase = $firebase;
    }

    /**
     * GET /api/super-admin/notifications
     * Retrieve list of sent notifications for Superadmin.
     */
    public function index(Request $request)
    {
        $notifications = AppNotification::with('user:id,name,email')
            ->orderBy('created_at', 'desc')
            ->get();

        return response()->json($notifications);
    }

    /**
     * DELETE /api/super-admin/notifications/{id}
     * Delete a notification from history.
     */
    public function destroy($id)
    {
        $notification = AppNotification::findOrFail($id);
        $notification->delete();

        return response()->json(['message' => 'Notifikasi berhasil dihapus dari riwayat.']);
    }

    /**
     * GET /api/super-admin/notifications/users
     * Get list of users with their FCM status.
     */
    public function users(Request $request)
    {
        $users = User::with('tenant:id,name', 'branch:id,name')
            ->select('id', 'name', 'email', 'tenant_id', 'branch_id', 'fcm_token', 'status')
            ->orderBy('name', 'asc')
            ->get();

        return response()->json($users);
    }

    /**
     * POST /api/super-admin/notifications/send
     * Send FCM push notification and save to database.
     */
    public function send(Request $request)
    {
        $data = $request->validate([
            'user_id' => 'nullable|exists:users,id',
            'title'   => 'required|string|max:150',
            'body'    => 'required|string|max:500',
            'data'    => 'nullable|array',
        ]);

        $title = $data['title'];
        $body  = $data['body'];
        $extra = $data['data'] ?? [];

        if (!empty($data['user_id'])) {
            // Send to a specific user
            $user = User::find($data['user_id']);
            if (!$user || !$user->fcm_token) {
                return response()->json([
                    'message' => 'User tidak ditemukan atau tidak memiliki token FCM terdaftar.'
                ], 422);
            }

            $result = $this->firebase->sendNotification($user->fcm_token, $title, $body, $extra);
            if ($result['success']) {
                // Save to history
                AppNotification::create([
                    'user_id' => $user->id,
                    'title'   => $title,
                    'body'    => $body,
                ]);

                return response()->json(['message' => 'Notifikasi berhasil dikirim ke ' . $user->name]);
            } else {
                return response()->json([
                    'message' => 'Gagal mengirim notifikasi via Firebase: ' . $result['message']
                ], 422);
            }
        } else {
            // Send to all users with active FCM tokens
            $users = User::whereNotNull('fcm_token')->get();
            if ($users->isEmpty()) {
                return response()->json(['message' => 'Tidak ada pengguna dengan token FCM aktif.'], 422);
            }

            $successCount = 0;
            $failCount = 0;

            foreach ($users as $user) {
                $result = $this->firebase->sendNotification($user->fcm_token, $title, $body, $extra);
                if ($result['success']) {
                    $successCount++;
                } else {
                    $failCount++;
                }
            }

            // Save broadcast to history (user_id = null)
            AppNotification::create([
                'user_id' => null,
                'title'   => $title,
                'body'    => $body,
            ]);

            return response()->json([
                'message' => "Pengiriman selesai. Berhasil: {$successCount}, Gagal: {$failCount}"
            ]);
        }
    }

    /**
     * GET /api/notifications
     * Retrieve notifications for the authenticated user.
     */
    public function getUserNotifications(Request $request)
    {
        $userId = $request->user()->id;

        $notifications = AppNotification::where(function ($query) use ($userId) {
                $query->where('user_id', $userId)
                      ->orWhereNull('user_id');
            })
            ->orderBy('created_at', 'desc')
            ->get();

        return response()->json($notifications);
    }

    /**
     * POST /api/notifications/{id}/read
     * Mark a user's notification as read.
     */
    public function markAsRead(Request $request, $id)
    {
        $userId = $request->user()->id;

        $notification = AppNotification::where('id', $id)
            ->where(function ($query) use ($userId) {
                $query->where('user_id', $userId)
                      ->orWhereNull('user_id');
            })
            ->firstOrFail();

        $notification->update([
            'read_at' => now()
        ]);

        return response()->json(['message' => 'Notifikasi ditandai sebagai dibaca.']);
    }

    /**
     * POST /api/notifications/read-all
     * Mark all notifications for the user as read.
     */
    public function markAllAsRead(Request $request)
    {
        $userId = $request->user()->id;

        AppNotification::where(function ($query) use ($userId) {
                $query->where('user_id', $userId)
                      ->orWhereNull('user_id');
            })
            ->whereNull('read_at')
            ->update([
                'read_at' => now()
            ]);

        return response()->json(['message' => 'Semua notifikasi ditandai sebagai dibaca.']);
    }
}
