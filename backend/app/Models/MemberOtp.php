<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class MemberOtp extends Model
{
    protected $fillable = [
        'tenant_id',
        'member_id',
        'otp_code',
        'expires_at',
        'used_at',
    ];

    protected $casts = [
        'expires_at' => 'datetime',
        'used_at'    => 'datetime',
    ];

    public function member()
    {
        return $this->belongsTo(Member::class);
    }

    public function isExpired(): bool
    {
        return $this->expires_at->isPast();
    }

    public function isUsed(): bool
    {
        return !is_null($this->used_at);
    }

    public function isValid(string $code): bool
    {
        return $this->otp_code === $code
            && !$this->isExpired()
            && !$this->isUsed();
    }
}
