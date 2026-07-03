<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class LogDiagnosticMiddleware
{
    /**
     * Handle an incoming request.
     *
     * @param  \Illuminate\Http\Request  $request
     * @param  \Closure(\Illuminate\Http\Request): (\Symfony\Component\HttpFoundation\Response)  $next
     */
    public function handle(\Illuminate\Http\Request $request, \Closure $next): \Symfony\Component\HttpFoundation\Response
    {
        $startTime = microtime(true);
        $response = $next($request);
        $durationMs = round((microtime(true) - $startTime) * 1000);

        try {
            $user = $request->user();
            if ($user && !$user->hasRole('super_admin')) {
                $tenantId = $user->tenant_id;
                
                if ($tenantId) {
                    $ip = $request->ip();
                    $userAgent = $request->header('User-Agent') ?? '';
                    $deviceInfo = $request->header('X-Device-Info');
                    
                    // Determine platform
                    $platform = 'Web Owner';
                    $uaLower = strtolower($userAgent);
                    if (str_contains($uaLower, 'expo') || str_contains($uaLower, 'okhttp') || str_contains($uaLower, 'owner-mobile') || str_contains($uaLower, 'dart') || str_contains($uaLower, 'react-native') || $deviceInfo) {
                        $platform = 'Mobile App';
                    } elseif ($request->is('*cashier*') || $request->is('*pos*') || str_contains($request->path(), 'cashier') || str_contains($request->path(), 'pos')) {
                        $platform = 'Web Cashier';
                    }

                    $date = date('Y-m-d');

                    // Find today's log for this tenant, IP and platform
                    $log = \App\Models\DiagnosticLog::where([
                        'tenant_id'  => $tenantId,
                        'ip_address' => $ip,
                        'platform'   => $platform,
                        'log_date'   => $date,
                    ])->first();

                    if ($log) {
                        $newCount = $log->request_count + 1;
                        $newLatency = round(($log->latency_ms * $log->request_count + $durationMs) / $newCount);
                        
                        $log->update([
                            'request_count' => $newCount,
                            'latency_ms'    => $newLatency,
                            'user_id'       => $user->id,
                            'user_agent'    => substr($userAgent, 0, 500),
                        ]);

                        if ($deviceInfo && !str_contains($log->isp, '[')) {
                            \App\Jobs\ResolveDiagnosticIspJob::dispatchSync($log->id, $ip, $deviceInfo);
                        } elseif ($log->isp === 'Resolving...' || $log->isp === 'Unknown') {
                            \App\Jobs\ResolveDiagnosticIspJob::dispatchSync($log->id, $ip, $deviceInfo);
                        }
                    } else {
                        $newLog = \App\Models\DiagnosticLog::create([
                            'tenant_id'     => $tenantId,
                            'user_id'       => $user->id,
                            'ip_address'    => $ip,
                            'user_agent'    => substr($userAgent, 0, 500),
                            'platform'      => $platform,
                            'latency_ms'    => $durationMs,
                            'request_count' => 1,
                            'log_date'      => $date,
                            'isp'           => 'Resolving...',
                        ]);

                        // Dispatch sync ISP lookup so it resolves instantly
                        \App\Jobs\ResolveDiagnosticIspJob::dispatchSync($newLog->id, $ip, $deviceInfo);
                    }
                }
            }
        } catch (\Exception $e) {
            // Fail silently to never block active request flow
        }

        return $response;
    }
}
