<?php

namespace App\Jobs;

use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class ResolveDiagnosticIspJob implements ShouldQueue
{
    use Queueable;

    protected $logId;
    protected $ipAddress;
    protected $deviceInfo;

    /**
     * Create a new job instance.
     */
    public function __construct(int $logId, string $ipAddress, ?string $deviceInfo = null)
    {
        $this->logId = $logId;
        $this->ipAddress = $ipAddress;
        $this->deviceInfo = $deviceInfo;
    }

    public function handle(): void
    {
        $log = \App\Models\DiagnosticLog::find($this->logId);
        if (!$log) return;

        $ip = $this->ipAddress;
        $isp = 'Unknown ISP';

        // Check for loopback and private IP ranges (e.g. Docker, LAN, VM networks)
        if ($ip === '127.0.0.1' || $ip === '::1' 
            || str_starts_with($ip, '192.168.') 
            || str_starts_with($ip, '10.') 
            || str_starts_with($ip, '127.')
            || preg_match('/^172\.(1[6-9]|2[0-9]|3[0-1])\./', $ip)
        ) {
            $isp = 'Localhost / Private Network';
        } else {
            try {
                $response = \Illuminate\Support\Facades\Http::timeout(5)->get("http://ip-api.com/json/{$ip}");
                
                if ($response->successful()) {
                    $data = $response->json();
                    
                    if (isset($data['status']) && $data['status'] === 'fail') {
                        $isp = 'Private IP / ' . ($data['message'] ?? 'Unknown');
                    } else {
                        $isp = $data['isp'] ?? $data['org'] ?? $data['as'] ?? 'Unknown ISP';
                    }
                } else {
                    $isp = 'Unknown ISP (HTTP ' . $response->status() . ')';
                }
            } catch (\Exception $e) {
                $isp = 'Unknown ISP (Timeout / Offline)';
                \Illuminate\Support\Facades\Log::error("Error resolving ISP for IP: {$ip} - " . $e->getMessage());
            }
        }

        // Append device information if present (especially for mobile apps)
        if ($this->deviceInfo) {
            $isp = $isp . ' [' . $this->deviceInfo . ']';
        }

        $log->update(['isp' => $isp]);
    }
}
