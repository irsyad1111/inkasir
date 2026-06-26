<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Laravel\Sanctum\HasApiTokens;

class Member extends Model
{
    use HasApiTokens, HasFactory, SoftDeletes;

    protected $fillable = [
        'tenant_id', 'member_code', 'name', 'phone', 'email', 'birthdate',
        'gender', 'address', 'photo', 'tier', 'total_points', 'total_spent',
        'total_transactions', 'is_active', 'joined_at',
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'birthdate' => 'date',
        'joined_at' => 'datetime',
        'total_points' => 'decimal:2',
        'total_spent' => 'decimal:2',
    ];

    public function tenant() { return $this->belongsTo(Tenant::class); }
    public function transactions() { return $this->hasMany(Transaction::class); }

    protected static function booted()
    {
        static::saved(function ($member) {
            \App\Services\InKasirSyncService::syncMember($member);
        });
    }
}
