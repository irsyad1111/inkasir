<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Member extends Model
{
    use HasFactory, SoftDeletes;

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
    public function points() { return $this->hasMany(MemberPoint::class); }
    public function transactions() { return $this->hasMany(Transaction::class); }

    public function getPointsValueAttribute(): float
    {
        $config = MemberPointConfig::where('tenant_id', $this->tenant_id)->first();
        if (!$config) return 0;
        return $this->total_points * $config->redeem_rate;
    }

    public static function generateCode(int $tenantId): string
    {
        $lastMember = static::withTrashed()
            ->where('tenant_id', $tenantId)
            ->where('member_code', 'like', 'MBR%')
            ->orderByRaw('CAST(SUBSTRING(member_code, 4) AS UNSIGNED) DESC')
            ->first();

        $lastNumber = 0;
        if ($lastMember) {
            $lastNumber = (int) substr($lastMember->member_code, 3);
        }

        return 'MBR' . str_pad($lastNumber + 1, 7, '0', STR_PAD_LEFT);
    }
}
