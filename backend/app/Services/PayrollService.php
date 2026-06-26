<?php

namespace App\Services;

use App\Models\{Employee, Payroll, Attendance};
use Carbon\Carbon;

class PayrollService
{
    public function generatePayroll(Employee $employee, string $period): Payroll
    {
        [$year, $month] = explode('-', $period);
        $daysInMonth   = Carbon::createFromDate($year, $month)->daysInMonth;

        // Ambil data absen bulan ini
        $attendances = Attendance::where('employee_id', $employee->id)
            ->whereYear('date', $year)->whereMonth('date', $month)->get();

        $expectedWorkingDays = 26; // Asumsi 26 hari kerja sebulan (Standar Toko 6 Hari Kerja)
        $presentDays  = $attendances->whereIn('status', ['present', 'late'])->count();
        $leaveDays    = $attendances->whereIn('status', ['leave', 'sick'])->count();
        $absentDays   = max(0, $expectedWorkingDays - $presentDays - $leaveDays);
        $lateDays     = $attendances->where('status', 'late')->count();
        $leaveDays    = $attendances->whereIn('status', ['leave', 'sick'])->count();
        $overtimeMins = $attendances->sum('overtime_minutes');
        $overtimeHours= round($overtimeMins / 60, 1);
        $lateMins     = $attendances->sum('late_minutes');

        // Hitung gaji berdasarkan tipe
        $baseSalary = match($employee->salary_type) {
            'monthly' => $employee->base_salary,
            'daily'   => $employee->base_salary * $presentDays,
            'hourly'  => $employee->base_salary * ($presentDays * 8),
        };

        // Tunjangan
        $dailyAllowance     = $employee->daily_allowance * $presentDays;
        $transportAllowance = $employee->transport_allowance * $presentDays;
        $mealAllowance      = $employee->meal_allowance * $presentDays;

        // Lembur: tarif 1.5x per jam
        $hourlyRate  = $employee->salary_type === 'monthly'
            ? $employee->base_salary / ($daysInMonth * 8) : $employee->base_salary;
        $overtimePay = $hourlyRate * 1.5 * $overtimeHours;

        $grossSalary = $baseSalary + $dailyAllowance + $transportAllowance + $mealAllowance + $overtimePay;

        // Potongan
        $lateDeduction   = $lateMins > 60 ? ($hourlyRate / 60) * $lateMins : 0; // toleransi 1 jam
        $absentDeduction = $employee->salary_type === 'monthly'
            ? ($baseSalary / $expectedWorkingDays) * $absentDays : 0;

        // BPJS Kesehatan: 1% karyawan
        $bpjsKes = $baseSalary * 0.01;
        // BPJS TK JHT: 2% karyawan
        $bpjsTk  = $baseSalary * 0.02;

        // PPh 21 (simplified: 5% jika gaji > 4.5jt setahun / PTKP)
        $annualIncome = $grossSalary * 12;
        $ptkp         = 54_000_000; // TK/0
        $pph21        = $annualIncome > $ptkp
            ? (($annualIncome - $ptkp) * 0.05) / 12 : 0;

        $totalDeductions = $lateDeduction + $absentDeduction + $bpjsKes + $bpjsTk + $pph21;
        $netSalary       = max(0, $grossSalary - $totalDeductions);

        return Payroll::updateOrCreate(
            ['employee_id' => $employee->id, 'period' => $period],
            [
                'tenant_id'           => $employee->tenant_id,
                'branch_id'           => $employee->branch_id,
                'working_days'        => $daysInMonth,
                'present_days'        => $presentDays,
                'absent_days'         => $absentDays,
                'late_days'           => $lateDays,
                'leave_days'          => $leaveDays,
                'overtime_hours'      => $overtimeHours,
                'base_salary'         => $baseSalary,
                'daily_allowance'     => $dailyAllowance,
                'transport_allowance' => $transportAllowance,
                'meal_allowance'      => $mealAllowance,
                'overtime_pay'        => $overtimePay,
                'gross_salary'        => $grossSalary,
                'late_deduction'      => $lateDeduction,
                'absent_deduction'    => $absentDeduction,
                'bpjs_kes_employee'   => $bpjsKes,
                'bpjs_tk_employee'    => $bpjsTk,
                'pph21'               => $pph21,
                'total_deductions'    => $totalDeductions,
                'net_salary'          => $netSalary,
                'status'              => 'draft',
            ]
        );
    }

    public function generateBulk(int $branchId, string $period): array
    {
        $employees = Employee::where('branch_id', $branchId)->where('is_active', true)->get();
        $results   = ['generated' => 0, 'failed' => 0, 'errors' => []];

        foreach ($employees as $employee) {
            try {
                $this->generatePayroll($employee, $period);
                $results['generated']++;
            } catch (\Exception $e) {
                $results['failed']++;
                $results['errors'][] = "{$employee->name}: {$e->getMessage()}";
            }
        }

        return $results;
    }
}
