<?php

namespace App\Http\Controllers\Api\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;

class UserController extends Controller
{
    /**
     * Display a listing of all users across the platform.
     */
    public function index(Request $request)
    {
        $users = User::with(['tenant', 'branch', 'roles'])
            ->when($request->search, function ($q) use ($request) {
                $q->where(function ($sub) use ($request) {
                    $sub->where('name', 'like', "%{$request->search}%")
                        ->orWhere('email', 'like', "%{$request->search}%")
                        ->orWhere('username', 'like', "%{$request->search}%");
                });
            })
            ->when($request->role, function ($q) use ($request) {
                $q->whereHas('roles', fn($sub) => $sub->where('name', $request->role));
            })
            ->when($request->status, fn($q) => $q->where('status', $request->status))
            ->latest()
            ->paginate($request->per_page ?? 15);

        $users->getCollection()->transform(function ($user) {
            if ($user->roles->isEmpty()) {
                $targetRole = $user->tenant_id ? 'admin' : 'super_admin';
                try {
                    $user->assignRole($targetRole);
                    $user->load('roles');
                } catch (\Exception $e) {}
            }
            return $user;
        });

        return response()->json($users);
    }

    /**
     * Toggle active/inactive status of a user.
     */
    public function toggleStatus(User $user)
    {
        // Prevent superadmin from disabling themselves
        if ($user->id === auth()->id()) {
            return response()->json(['message' => 'Anda tidak dapat menonaktifkan akun sendiri.'], 422);
        }

        $newStatus = $user->status === 'active' ? 'inactive' : 'active';
        $user->update(['status' => $newStatus]);

        return response()->json([
            'message' => "User {$user->name} berhasil " . ($newStatus === 'active' ? 'diaktifkan' : 'dinonaktifkan') . ".",
            'user' => $user->load(['tenant', 'branch', 'roles'])
        ]);
    }

    /**
     * Force reset a user's password from superadmin.
     */
    public function resetPassword(Request $request, User $user)
    {
        $data = $request->validate([
            'password' => 'required|string|min:6',
        ]);

        $user->update([
            'password' => bcrypt($data['password']),
        ]);

        return response()->json([
            'message' => "Password untuk user {$user->name} berhasil direset."
        ]);
    }
}
