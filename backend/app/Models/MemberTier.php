<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class MemberTier extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'name',
        'color',
        'min_points',
        'min_spent',
        'discount_rate',
        'benefits',
    ];

    protected $casts = [
        'benefits' => 'array',
    ];
}
