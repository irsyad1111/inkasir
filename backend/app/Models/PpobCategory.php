<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PpobCategory extends Model
{
    protected $fillable = ['name', 'slug', 'icon', 'color', 'sort_order', 'is_active'];
    protected $casts = ['is_active' => 'boolean'];

    public function products() { return $this->hasMany(PpobProduct::class, 'category_id'); }
}
