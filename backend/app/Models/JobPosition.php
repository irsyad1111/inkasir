<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class JobPosition extends Model
{
    use HasFactory;

    protected $fillable = ['tenant_id', 'name', 'description'];

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }
}
