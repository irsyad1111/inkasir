<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class CheckAdminAccess
{
    /**
     * Handle an incoming request.
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (!$user) {
            return response()->json(['message' => 'Unauthorized.'], 401);
        }

        // Super Admin, Admin, and Manager have automatic access
        if ($user->hasAnyRole(['super_admin', 'admin', 'manager'])) {
            return $next($request);
        }

        // Employees/Staff check custom_permissions
        $permissions = $user->custom_permissions;
        if (is_array($permissions)) {
            // Check if user has any custom permission other than 'pos_access'
            foreach ($permissions as $perm) {
                if ($perm !== 'pos_access') {
                    return $next($request);
                }
            }
        }

        return response()->json([
            'message' => 'Akses ditolak. Anda tidak memiliki izin untuk mengakses panel admin.'
        ], 403);
    }
}
