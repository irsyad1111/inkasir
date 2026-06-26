<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Employee extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'tenant_id', 'branch_id', 'user_id', 'employee_code', 'name',
        'nik', 'ktp', 'photo', 'phone', 'email', 'address', 'birthdate', 'gender',
        'position', 'department', 'join_date', 'resign_date', 'employment_type',
        'salary_type', 'base_salary', 'daily_allowance', 'transport_allowance',
        'meal_allowance', 'bank_name', 'bank_account', 'bank_holder', 'is_active', 'require_attendance', 'meta',
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'require_attendance' => 'boolean',
        'birthdate' => 'date',
        'join_date' => 'date',
        'resign_date' => 'date',
        'meta' => 'array',
        'base_salary' => 'decimal:2',
        'daily_allowance' => 'decimal:2',
        'transport_allowance' => 'decimal:2',
        'meal_allowance' => 'decimal:2',
    ];

    public function tenant() { return $this->belongsTo(Tenant::class); }
    public function branch() { return $this->belongsTo(Branch::class); }
    public function user() { return $this->belongsTo(User::class); }
    public function attendances() { return $this->hasMany(Attendance::class); }
    public function leaveRequests() { return $this->hasMany(LeaveRequest::class); }
    public function payrolls() { return $this->hasMany(Payroll::class); }
    public function schedules() { return $this->hasMany(EmployeeSchedule::class); }

    public function getAttendanceForMonth(string $period): array
    {
        [$year, $month] = explode('-', $period);
        $attendances = $this->attendances()
            ->whereYear('date', $year)
            ->whereMonth('date', $month)
            ->get();

        return [
            'present' => $attendances->where('status', 'present')->count(),
            'absent' => $attendances->where('status', 'absent')->count(),
            'late' => $attendances->where('status', 'late')->count(),
            'leave' => $attendances->where('status', 'leave')->count(),
            'sick' => $attendances->where('status', 'sick')->count(),
            'total_late_minutes' => $attendances->sum('late_minutes'),
            'total_overtime_minutes' => $attendances->sum('overtime_minutes'),
        ];
    }

    public static function generateCode(int $tenantId): string
    {
        $last = static::where('tenant_id', $tenantId)->withTrashed()->count() + 1;
        return 'EMP' . str_pad($last, 6, '0', STR_PAD_LEFT);
    }
}
