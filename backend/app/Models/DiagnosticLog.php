<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DiagnosticLog extends Model
{
    protected $fillable = [
        'tenant_id',
        'user_id',
        'ip_address',
        'isp',
        'user_agent',
        'platform',
        'latency_ms',
        'request_count',
        'log_date',
    ];

    protected $casts = [
        'log_date' => 'date',
    ];

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
