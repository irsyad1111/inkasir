<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class AiUsageLog extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'user_id',
        'feature_key',
        'feature_name',
        'action_summary',
        'status',
        'ip_address',
    ];

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Helper to safely log AI Usage without throwing errors
     */
    public static function logUsage($featureKey, $featureName, $user = null, $actionSummary = null, $status = 'success')
    {
        try {
            if (!$user && auth()->check()) {
                $user = auth()->user();
            }

            $tenantId = $user ? $user->tenant_id : null;
            $userId   = $user ? $user->id : null;

            return static::create([
                'tenant_id'      => $tenantId,
                'user_id'        => $userId,
                'feature_key'    => $featureKey,
                'feature_name'   => $featureName,
                'action_summary' => $actionSummary,
                'status'         => $status,
                'ip_address'     => request()->ip(),
            ]);
        } catch (\Throwable $e) {
            // Silently catch if table isn't migrated yet
            return null;
        }
    }
}
