<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class TenantQrisRequest extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'owner_name',
        'ktp_number',
        'ktp_image',
        'business_location',
        'business_image',
        'status',
        'rejection_reason',
    ];

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }
}
