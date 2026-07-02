<?php

namespace App\Jobs;

use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class ResolveDiagnosticIspJob implements ShouldQueue
{
    use Queueable;

    protected $logId;
    protected $ipAddress;

    /**
     * Create a new job instance.
     */
    public function __construct(int $logId, string $ipAddress)
    {
        $this->logId = $logId;
        $this->ipAddress = $ipAddress;
    }

    /**
     * Execute the job.
     */
    public function handle(): void
    {
        if ($this->ipAddress === '127.0.0.1' || $this->ipAddress === '::1' || str_starts_with($this->ipAddress, '192.168.')) {
            $log = \App\Models\DiagnosticLog::find($this->logId);
            if ($log) {
                $log->update(['isp' => 'Localhost / LAN Network']);
            }
            return;
        }

        try {
            $response = \Illuminate\Support\Facades\Http::timeout(5)->get("http://ip-api.com/json/{$this->ipAddress}");
            
            if ($response->successful()) {
                $data = $response->json();
                $isp = $data['isp'] ?? $data['org'] ?? $data['as'] ?? 'Unknown ISP';
                
                $log = \App\Models\DiagnosticLog::find($this->logId);
                if ($log) {
                    $log->update(['isp' => $isp]);
                }
            } else {
                \Illuminate\Support\Facades\Log::warning("Failed to resolve ISP for IP: {$this->ipAddress}");
            }
        } catch (\Exception $e) {
            \Illuminate\Support\Facades\Log::error("Error resolving ISP for IP: {$this->ipAddress} - " . $e->getMessage());
        }
    }
}
