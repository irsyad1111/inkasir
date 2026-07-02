<?php

namespace App\Http\Controllers\Api\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\DiagnosticLog;
use Illuminate\Http\Request;

class DiagnosticController extends Controller
{
    /**
     * Display a listing of diagnostic logs.
     */
    public function index(Request $request)
    {
        $query = DiagnosticLog::with(['tenant', 'user']);

        // Search filter
        if ($request->has('search') && !empty($request->search)) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('ip_address', 'like', "%{$search}%")
                  ->orWhere('isp', 'like', "%{$search}%")
                  ->orWhere('platform', 'like', "%{$search}%")
                  ->orWhereHas('tenant', function ($t) use ($search) {
                      $t->where('name', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%");
                  });
            });
        }

        // Platform filter
        if ($request->has('platform') && !empty($request->platform)) {
            $query->where('platform', $request->platform);
        }

        // Latency filter (e.g. slow logs only)
        if ($request->has('slow_only') && $request->slow_only === 'true') {
            $query->where('latency_ms', '>', 500);
        }

        $logs = $query->orderBy('updated_at', 'desc')->paginate(20);

        return response()->json($logs);
    }
}
