<?php

namespace App\Http\Controllers\Api\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\AiUsageLog;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class AiAnalyticsController extends Controller
{
    /**
     * Get AI Usage Analytics overview, charts data, leaderboard, and paginated logs.
     */
    public function index(Request $request)
    {
        if (!Schema::hasTable('ai_usage_logs')) {
            return response()->json([
                'total_usage' => 0,
                'unique_merchants_count' => 0,
                'most_popular_ai' => 'Belum Ada',
                'success_rate' => 100,
                'feature_breakdown' => [],
                'usage_trend' => [],
                'top_ai_users' => [],
                'logs' => [
                    'data' => [],
                    'total' => 0,
                    'current_page' => 1,
                    'per_page' => 15,
                ]
            ]);
        }

        $totalUsage = AiUsageLog::count();
        $uniqueMerchantsCount = AiUsageLog::whereNotNull('tenant_id')->distinct('tenant_id')->count('tenant_id');

        // Most Popular AI
        $popular = AiUsageLog::select('feature_name', DB::raw('count(*) as count'))
            ->groupBy('feature_name')
            ->orderByDesc('count')
            ->first();
        $mostPopularAi = $popular ? $popular->feature_name : 'Belum Ada';

        // Success Rate
        $successCount = AiUsageLog::where('status', 'success')->count();
        $successRate = $totalUsage > 0 ? round(($successCount / $totalUsage) * 100, 1) : 100;

        // 1. Feature Breakdown (Count per feature_key & name)
        $featureBreakdown = AiUsageLog::select('feature_key', 'feature_name', DB::raw('count(*) as count'))
            ->groupBy('feature_key', 'feature_name')
            ->orderByDesc('count')
            ->get();

        // 2. Usage Trend over Last 6 Months
        $usageTrend = [];
        for ($i = 5; $i >= 0; $i--) {
            $month = now()->subMonths($i);
            $count = AiUsageLog::whereYear('created_at', $month->year)
                ->whereMonth('created_at', $month->month)
                ->count();
            $usageTrend[] = [
                'month' => $month->format('M Y'),
                'count' => $count,
            ];
        }

        // 3. Top AI Power User Merchants
        $topAiUsers = AiUsageLog::select('tenant_id', DB::raw('count(*) as usage_count'))
            ->whereNotNull('tenant_id')
            ->with(['tenant:id,name,email,logo'])
            ->groupBy('tenant_id')
            ->orderByDesc('usage_count')
            ->limit(5)
            ->get();

        // 4. Paginated Logs with filters
        $logs = AiUsageLog::with(['user:id,name,email', 'tenant:id,name,email'])
            ->when($request->search, function ($q) use ($request) {
                $search = $request->search;
                $q->where(function ($sub) use ($search) {
                    $sub->where('action_summary', 'like', "%{$search}%")
                        ->orWhere('feature_name', 'like', "%{$search}%")
                        ->orWhereHas('user', fn($u) => $u->where('name', 'like', "%{$search}%")->orWhere('email', 'like', "%{$search}%"))
                        ->orWhereHas('tenant', fn($t) => $t->where('name', 'like', "%{$search}%"));
                });
            })
            ->when($request->feature_key, fn($q) => $q->where('feature_key', $request->feature_key))
            ->when($request->status, fn($q) => $q->where('status', $request->status))
            ->latest()
            ->paginate($request->per_page ?? 15);

        return response()->json([
            'total_usage'            => $totalUsage,
            'unique_merchants_count' => $uniqueMerchantsCount,
            'most_popular_ai'        => $mostPopularAi,
            'success_rate'           => $successRate,
            'feature_breakdown'      => $featureBreakdown,
            'usage_trend'            => $usageTrend,
            'top_ai_users'           => $topAiUsers,
            'logs'                   => $logs,
        ]);
    }
}
