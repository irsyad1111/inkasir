<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Unit extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'name',
        'abbreviation',
        'sort_order',
    ];

    public function products()
    {
        return $this->hasMany(Product::class);
    }
}
