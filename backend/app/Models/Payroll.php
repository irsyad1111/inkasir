<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Payroll extends Model
{
    protected $fillable = [
        'employee_id', 'tenant_id', 'branch_id', 'period',
        'working_days', 'present_days', 'absent_days', 'late_days', 'leave_days', 'overtime_hours',
        'base_salary', 'daily_allowance', 'transport_allowance', 'meal_allowance',
        'overtime_pay', 'bonus', 'gross_salary',
        'late_deduction', 'absent_deduction', 'bpjs_kes_employee', 'bpjs_tk_employee',
        'pph21', 'other_deductions', 'total_deductions', 'net_salary',
        'status', 'approved_by', 'approved_at', 'paid_at', 'notes',
    ];

    protected $casts = [
        'approved_at' => 'datetime',
        'paid_at' => 'datetime',
        'base_salary' => 'decimal:2',
        'gross_salary' => 'decimal:2',
        'net_salary' => 'decimal:2',
        'total_deductions' => 'decimal:2',
    ];

    public function employee() { return $this->belongsTo(Employee::class); }
    public function tenant() { return $this->belongsTo(Tenant::class); }
    public function branch() { return $this->belongsTo(Branch::class); }
    public function approver() { return $this->belongsTo(User::class, 'approved_by'); }
}
