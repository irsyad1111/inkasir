<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class StockOpname extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id', 'branch_id', 'user_id',
        'opname_number', 'opname_date', 'status', 'notes',
    ];

    protected $casts = [
        'opname_date' => 'date',
    ];

    public function branch() { return $this->belongsTo(Branch::class); }
    public function user() { return $this->belongsTo(User::class); }
    public function items() { return $this->hasMany(StockOpnameItem::class); }
}
