<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Supplier extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'tenant_id', 'name', 'code', 'contact_name', 'phone', 'email',
        'address', 'npwp', 'balance', 'is_active', 'notes',
    ];

    protected $casts = ['is_active' => 'boolean', 'balance' => 'decimal:2'];

    public function tenant() { return $this->belongsTo(Tenant::class); }
    public function products() { return $this->hasMany(Product::class); }
    public function purchaseOrders() { return $this->hasMany(PurchaseOrder::class); }
}
