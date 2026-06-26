<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PpobPriceSetting extends Model
{
    protected $fillable = ['ppob_product_id', 'tenant_id', 'sell_price', 'profit', 'is_active'];
    protected $casts = ['sell_price' => 'decimal:2', 'profit' => 'decimal:2', 'is_active' => 'boolean'];

    public function ppobProduct() { return $this->belongsTo(PpobProduct::class); }
    public function tenant() { return $this->belongsTo(Tenant::class); }
}
