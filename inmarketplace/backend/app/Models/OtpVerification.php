<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class OtpVerification extends Model
{
    protected $table = 'otp_verifications';

    protected $fillable = [
        'identifier',
        'channel',
        'code',
        'purpose',
        'is_used',
        'expires_at',
    ];

    protected $casts = [
        'is_used'    => 'boolean',
        'expires_at' => 'datetime',
    ];

    /**
     * Check if OTP code is expired.
     */
    public function isExpired(): bool
    {
        return $this->expires_at->isPast();
    }

    /**
     * Validate the OTP code.
     */
    public function isValid(string $code): bool
    {
        return !$this->is_used && !$this->isExpired() && $this->code === $code;
    }
}
