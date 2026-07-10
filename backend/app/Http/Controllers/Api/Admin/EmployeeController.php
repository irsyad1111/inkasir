<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\{Employee, Attendance, LeaveRequest, Payroll, WorkSchedule, EmployeeSchedule, User};
use App\Services\PayrollService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;

class EmployeeController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('employee_view', $user->custom_permissions)) {
                abort(403, 'Anda tidak memiliki akses ke data karyawan.');
            }
        }
        $tenantId = $user->tenant_id;
        $branchId = $request->user()->branch_id ?? $request->branch_id;

        $employees = Employee::with(['branch', 'user'])
            ->where('tenant_id', $tenantId)
            ->when($branchId, fn($q) => $q->where('branch_id', $branchId))
            ->when($request->search, fn($q) => $q->where('name', 'like', "%{$request->search}%")
                ->orWhere('employee_code', 'like', "%{$request->search}%"))
            ->when($request->is_active !== null, fn($q) => $q->where('is_active', $request->boolean('is_active')))
            ->latest()->paginate($request->per_page ?? 20);

        return response()->json($employees);
    }

    public function store(Request $request)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('employee_create', $user->custom_permissions)) {
                abort(403, 'Anda tidak memiliki akses untuk menambah karyawan.');
            }
        }
        $tenantId = $user->tenant_id;
        $data = $request->validate([
            'branch_id'          => 'nullable|exists:branches,id',
            'name'               => 'required|string|max:100',
            'nik'                => 'nullable|string|max:20',
            'ktp'                => 'nullable|string|max:20',
            'phone'              => 'nullable|string|max:20',
            'email'              => 'nullable|email',
            'address'            => 'nullable|string',
            'birthdate'          => 'nullable|date',
            'gender'             => 'nullable|in:male,female',
            'position'           => 'nullable|string|max:100',
            'department'         => 'nullable|string|max:100',
            'join_date'          => 'required|date',
            'employment_type'    => 'required|in:permanent,contract,parttime,internship',
            'salary_type'        => 'required|in:monthly,daily,hourly',
            'base_salary'        => 'required|numeric|min:0',
            'daily_allowance'    => 'nullable|numeric|min:0',
            'transport_allowance'=> 'nullable|numeric|min:0',
            'meal_allowance'     => 'nullable|numeric|min:0',
            'bank_name'          => 'nullable|string|max:50',
            'bank_account'       => 'nullable|string|max:50',
            'bank_holder'        => 'nullable|string|max:100',
            'is_active'          => 'boolean',
            'require_attendance' => 'boolean',
            // Akun Login Kasir
            'login_email'    => 'nullable|email|unique:users,email',
            'login_password' => 'nullable|string|min:6',
            'login_pin'      => 'nullable|digits:6',
            'login_role'     => 'nullable|in:employee,admin',
            'permissions'    => 'nullable|array',
        ]);

        if ($request->hasFile('photo')) {
            $data['photo'] = $request->file('photo')->store('employees/' . $tenantId, 'public');
        }

        $data['tenant_id'] = $tenantId;
        $data['branch_id'] = $data['branch_id'] ?? $request->user()->branch_id;
        $data['employee_code'] = Employee::generateCode($tenantId);

        if (!empty($data['login_email']) && !empty($data['login_password'])) {
            $tenant = \App\Models\Tenant::find($tenantId);
            $sub = $tenant->activeSubscription()->with('plan')->first();
            
            $max = 2; // Default fallback for starter / no subscription
            if ($sub && $sub->plan) {
                $max = $sub->plan->max_users;
            } else {
                $starterPlan = \App\Models\SubscriptionPlan::where('slug', 'starter')->first();
                if ($starterPlan) {
                    $max = $starterPlan->max_users;
                }
            }

            $count = User::where('tenant_id', $tenantId)->count();
            if ($count >= $max) {
                return response()->json(['message' => "Limitasi paket terlampaui. Maksimal akun staff Anda adalah {$max}."], 422);
            }
        }

        return DB::transaction(function () use ($data, $request, $tenantId) {
            // Buat akun User untuk login kasir jika email disediakan
            if (!empty($data['login_email']) && !empty($data['login_password'])) {
                $user = User::create([
                    'tenant_id' => $tenantId,
                    'branch_id' => $data['branch_id'] ?? null,
                    'name'      => $data['name'],
                    'email'     => $data['login_email'],
                    'password'  => Hash::make($data['login_password']),
                    'pin'       => $data['login_pin'] ?? null,
                    'status'    => 'active',
                    'custom_permissions' => $request->input('permissions', ['pos_access']),
                ]);
                if (!empty($data['login_role']) && $data['login_role'] === 'admin') {
                    $user->assignRole('admin');
                }
                $data['user_id'] = $user->id;
            }

            // Hapus field login dari data employee sebelum create
            unset($data['login_email'], $data['login_password'], $data['login_pin'], $data['login_role'], $data['permissions']);

            $employee = Employee::create($data);
            return response()->json(['message' => 'Karyawan berhasil ditambahkan.', 'employee' => $employee->load('user')], 201);
        });
    }

    public function show(Request $request, Employee $employee)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('employee_view', $user->custom_permissions)) {
                abort(403, 'Anda tidak memiliki akses ke data karyawan.');
            }
        }
        abort_if($employee->tenant_id !== $user->tenant_id, 403);
        return response()->json($employee->load(['branch', 'user', 'schedules.workSchedule']));
    }

    public function update(Request $request, Employee $employee)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('employee_edit', $user->custom_permissions)) {
                abort(403, 'Anda tidak memiliki akses untuk mengubah karyawan.');
            }
        }
        abort_if($employee->tenant_id !== $user->tenant_id, 403);
        $data = $request->validate([
            'branch_id'          => 'sometimes|exists:branches,id',
            'name'               => 'sometimes|string|max:100',
            'nik'                => 'nullable|string|max:20',
            'phone'              => 'nullable|string|max:20',
            'email'              => 'nullable|email',
            'address'            => 'nullable|string',
            'position'           => 'nullable|string|max:100',
            'salary_type'        => 'sometimes|in:monthly,daily,hourly',
            'base_salary'        => 'sometimes|numeric|min:0',
            'daily_allowance'    => 'nullable|numeric|min:0',
            'transport_allowance'=> 'nullable|numeric|min:0',
            'meal_allowance'     => 'nullable|numeric|min:0',
            'is_active'          => 'boolean',
            'require_attendance' => 'boolean',
            // Akun Login Kasir
            'login_email'    => 'nullable|email|unique:users,email,' . ($employee->user_id ?? 'NULL'),
            'login_password' => 'nullable|string|min:6',
            'login_pin'      => 'nullable|digits:6',
            'login_role'     => 'nullable|in:employee,admin',
            'permissions'    => 'nullable|array',
        ]);

        if ($request->hasFile('photo')) {
            if ($employee->photo) Storage::disk('public')->delete($employee->photo);
            $data['photo'] = $request->file('photo')->store('employees/' . $employee->tenant_id, 'public');
        }

        if (!empty($data['login_email']) && (!$employee->user_id || !$employee->user)) {
            $tenant = \App\Models\Tenant::find($employee->tenant_id);
            $sub = $tenant->activeSubscription()->with('plan')->first();
            
            $max = 2; // Default fallback for starter / no subscription
            if ($sub && $sub->plan) {
                $max = $sub->plan->max_users;
            } else {
                $starterPlan = \App\Models\SubscriptionPlan::where('slug', 'starter')->first();
                if ($starterPlan) {
                    $max = $starterPlan->max_users;
                }
            }

            $count = User::where('tenant_id', $employee->tenant_id)->count();
            if ($count >= $max) {
                return response()->json(['message' => "Limitasi paket terlampaui. Maksimal akun staff Anda adalah {$max}."], 422);
            }
        }

        return DB::transaction(function () use ($data, $employee, $request) {
            // Update atau buat akun User untuk login kasir
            if (!empty($data['login_email'])) {
                if ($employee->user_id && $employee->user) {
                    // Update existing user
                    $updateData = [
                        'name'      => $data['name'] ?? $employee->user->name,
                        'email'     => $data['login_email'],
                        'branch_id' => $data['branch_id'] ?? $employee->user->branch_id,
                    ];
                    if (!empty($data['login_password'])) {
                        $updateData['password'] = Hash::make($data['login_password']);
                    }
                    if (!empty($data['login_pin'])) {
                        $updateData['pin'] = $data['login_pin'];
                    }
                    if ($request->has('permissions')) {
                        $updateData['custom_permissions'] = $request->permissions;
                    }
                    $employee->user->update($updateData);
                    if (!empty($data['login_role'])) {
                        if ($data['login_role'] === 'admin') {
                            $employee->user->syncRoles(['admin']);
                        } else {
                            $employee->user->roles()->detach();
                        }
                    }
                } else {
                    // Buat akun baru
                    if (empty($data['login_password'])) {
                        return response()->json(['message' => 'Password diperlukan untuk membuat akun baru.'], 422);
                    }
                    $user = User::create([
                        'tenant_id' => $employee->tenant_id,
                        'branch_id' => $data['branch_id'] ?? $employee->branch_id,
                        'name'      => $data['name'] ?? $employee->name,
                        'email'     => $data['login_email'],
                        'password'  => Hash::make($data['login_password']),
                        'pin'       => $data['login_pin'] ?? null,
                        'status'    => 'active',
                        'custom_permissions' => $request->input('permissions', ['pos_access']),
                    ]);
                    if (!empty($data['login_role']) && $data['login_role'] === 'admin') {
                        $user->assignRole('admin');
                    }
                    $data['user_id'] = $user->id;
                }
            } else {
                // Email login kosong, tapi jika sudah ada akun login kustom permissions bisa diupdate
                if ($employee->user_id && $employee->user && $request->has('permissions')) {
                    $employee->user->update(['custom_permissions' => $request->permissions]);
                }
            }

            unset($data['login_email'], $data['login_password'], $data['login_pin'], $data['login_role'], $data['permissions']);
            $employee->update($data);
            return response()->json(['message' => 'Data karyawan diperbarui.', 'employee' => $employee->fresh()->load('user')]);
        });
    }

    public function attendances(Request $request)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('employee_view', $user->custom_permissions)) {
                abort(403, 'Anda tidak memiliki akses ke data absensi karyawan.');
            }
        }
        $tenantId = $user->tenant_id;
        if ($tenantId) {
            $tenant = \App\Models\Tenant::find($tenantId);
            $hasAttendance = $tenant && $tenant->hasModule('inabsen');

            if (!$hasAttendance) {
                return response()->json(['message' => 'Fitur absensi tidak aktif untuk paket langganan Anda.'], 403);
            }
        }
        $branchId = $request->user()->branch_id ?? $request->branch_id;

        $attendances = Attendance::with(['employee:id,name,employee_code', 'branch:id,name'])
            ->whereHas('employee', fn($q) => $q->where('tenant_id', $tenantId))
            ->when($branchId, fn($q) => $q->where('branch_id', $branchId))
            ->when($request->date, fn($q) => $q->where('date', $request->date))
            ->when($request->month, fn($q) => $q->whereMonth('date', explode('-', $request->month)[1])->whereYear('date', explode('-', $request->month)[0]))
            ->latest('date')->paginate($request->per_page ?? 30);

        return response()->json($attendances);
    }

    public function todayAttendance(Request $request)
    {
        $employee = Employee::where('user_id', $request->user()->id)->first();
        if (!$employee) {
            return response()->json(['message' => 'Data karyawan tidak ditemukan.'], 404);
        }
        $today = now('Asia/Jakarta')->toDateString();
        $attendance = Attendance::where('employee_id', $employee->id)->where('date', $today)->first();

        $tenant = \App\Models\Tenant::find($employee->tenant_id);
        $settings = $tenant->settings ?? [];

        $hasAttendance = $tenant && $tenant->hasModule('inabsen');

        return response()->json([
            'attendance'              => $attendance,
            'require_attendance'      => (bool) ($hasAttendance && $employee->require_attendance),
            'require_location'        => (bool) ($settings['attendance_require_location'] ?? false),
            'require_selfie'          => (bool) ($settings['attendance_require_selfie'] ?? false),
            'plan_has_attendance'     => (bool) $hasAttendance,
            'location_lat'            => $settings['attendance_location_lat'] ?? null,
            'location_lng'            => $settings['attendance_location_lng'] ?? null,
            'location_radius'         => (int) ($settings['attendance_location_radius'] ?? 100),
            'clock_in_enabled'        => (bool) ($settings['attendance_clock_in_enabled'] ?? false),
            'clock_in_start'          => $settings['attendance_clock_in_start'] ?? '07:00',
            'clock_in_end'            => $settings['attendance_clock_in_end'] ?? '10:00',
            'clock_out_start'         => $settings['attendance_clock_out_start'] ?? '16:00',
            'clock_out_end'           => $settings['attendance_clock_out_end'] ?? '20:00',
        ]);
    }

    public function clockIn(Request $request)
    {
        $employee = Employee::where('user_id', $request->user()->id)->firstOrFail();
        $today = now('Asia/Jakarta')->toDateString();

        $tenant = \App\Models\Tenant::find($employee->tenant_id);
        $hasAttendance = $tenant && $tenant->hasModule('inabsen');

        if (!$hasAttendance) {
            return response()->json(['message' => 'Fitur absensi tidak aktif untuk paket langganan Anda. Silakan hubungi Owner untuk upgrade paket.'], 403);
        }

        $attendance = Attendance::where('employee_id', $employee->id)->where('date', $today)->first();
        if ($attendance && $attendance->clock_in) {
            return response()->json(['message' => 'Sudah melakukan absen masuk hari ini.'], 400);
        }

        $settings = $tenant->settings ?? [];
        $requireLocation = (bool) ($settings['attendance_require_location'] ?? false);
        $requireSelfie   = (bool) ($settings['attendance_require_selfie'] ?? false);
        $locationLat     = $settings['attendance_location_lat'] ?? null;
        $locationLng     = $settings['attendance_location_lng'] ?? null;
        $locationRadius  = (int) ($settings['attendance_location_radius'] ?? 100);
        $clockInEnabled  = (bool) ($settings['attendance_clock_in_enabled'] ?? false);
        $clockInStart    = $settings['attendance_clock_in_start'] ?? '07:00';
        $clockInEnd      = $settings['attendance_clock_in_end'] ?? '10:00';

        // Validasi time window
        if ($clockInEnabled) {
            $now = now('Asia/Jakarta')->format('H:i');
            if ($now < $clockInStart || $now > $clockInEnd) {
                return response()->json([
                    'message' => "Waktu absen masuk hanya diperbolehkan antara {$clockInStart} - {$clockInEnd}. Saat ini jam {$now}."
                ], 422);
            }
        }

        $rules = [
            'latitude'  => $requireLocation ? 'required|numeric' : 'nullable|numeric',
            'longitude' => $requireLocation ? 'required|numeric' : 'nullable|numeric',
            'photo'     => $requireSelfie   ? 'required|image'   : 'nullable|image',
        ];

        $data = $request->validate($rules);

        // Validasi geofencing jika lokasi toko sudah diset
        if ($requireLocation && $locationLat && $locationLng) {
            $userLat = $data['latitude'] ?? null;
            $userLng = $data['longitude'] ?? null;
            if ($userLat !== null && $userLng !== null) {
                $distance = $this->haversineDistance($locationLat, $locationLng, $userLat, $userLng);
                if ($distance > $locationRadius) {
                    return response()->json([
                        'message' => "Anda berada {$distance}m dari lokasi toko. Absensi hanya diizinkan dalam radius {$locationRadius} meter."
                    ], 422);
                }
            }
        }

        $photoPath = null;
        if ($request->hasFile('photo')) {
            $photoPath = $this->compressAndStoreImage($request->file('photo'), "attendances/{$employee->tenant_id}/" . now('Asia/Jakarta')->format('Y-m'));
        }

        // Cek jadwal untuk hitung keterlambatan (Simplified)
        $lateMinutes = 0; // TODO: implement logic with WorkSchedule

        Attendance::updateOrCreate(
            ['employee_id' => $employee->id, 'date' => $today],
            [
                'branch_id'          => $employee->branch_id,
                'clock_in'           => now('Asia/Jakarta')->toTimeString(),
                'clock_in_latitude'  => $data['latitude'] ?? null,
                'clock_in_longitude' => $data['longitude'] ?? null,
                'clock_in_photo'     => $photoPath,
                'status'             => $lateMinutes > 0 ? 'late' : 'present',
                'late_minutes'       => $lateMinutes,
            ]
        );

        return response()->json(['message' => 'Absen masuk berhasil.']);
    }

    public function clockOut(Request $request)
    {
        $employee = Employee::where('user_id', $request->user()->id)->firstOrFail();
        $today = now('Asia/Jakarta')->toDateString();

        $tenant = \App\Models\Tenant::find($employee->tenant_id);
        $hasAttendance = $tenant && $tenant->hasModule('inabsen');

        if (!$hasAttendance) {
            return response()->json(['message' => 'Fitur absensi tidak aktif untuk paket langganan Anda. Silakan hubungi Owner untuk upgrade paket.'], 403);
        }

        $attendance = Attendance::where('employee_id', $employee->id)->where('date', $today)->first();
        if (!$attendance || !$attendance->clock_in) {
            return response()->json(['message' => 'Belum melakukan absen masuk.'], 400);
        }
        if ($attendance->clock_out) {
            return response()->json(['message' => 'Sudah melakukan absen keluar.'], 400);
        }

        $settings = $tenant->settings ?? [];
        $requireLocation = (bool) ($settings['attendance_require_location'] ?? false);
        $requireSelfie   = (bool) ($settings['attendance_require_selfie'] ?? false);
        $locationLat     = $settings['attendance_location_lat'] ?? null;
        $locationLng     = $settings['attendance_location_lng'] ?? null;
        $locationRadius  = (int) ($settings['attendance_location_radius'] ?? 100);
        $clockInEnabled  = (bool) ($settings['attendance_clock_in_enabled'] ?? false);
        $clockOutStart   = $settings['attendance_clock_out_start'] ?? '16:00';
        $clockOutEnd     = $settings['attendance_clock_out_end'] ?? '20:00';

        // Validasi time window
        if ($clockInEnabled) {
            $now = now('Asia/Jakarta')->format('H:i');
            if ($now < $clockOutStart || $now > $clockOutEnd) {
                return response()->json([
                    'message' => "Waktu absen keluar hanya diperbolehkan antara {$clockOutStart} - {$clockOutEnd}. Saat ini jam {$now}."
                ], 422);
            }
        }

        $rules = [
            'latitude'  => $requireLocation ? 'required|numeric' : 'nullable|numeric',
            'longitude' => $requireLocation ? 'required|numeric' : 'nullable|numeric',
            'photo'     => $requireSelfie   ? 'required|image'   : 'nullable|image',
        ];

        $data = $request->validate($rules);

        // Validasi geofencing
        if ($requireLocation && $locationLat && $locationLng) {
            $userLat = $data['latitude'] ?? null;
            $userLng = $data['longitude'] ?? null;
            if ($userLat !== null && $userLng !== null) {
                $distance = $this->haversineDistance($locationLat, $locationLng, $userLat, $userLng);
                if ($distance > $locationRadius) {
                    return response()->json([
                        'message' => "Anda berada {$distance}m dari lokasi toko. Absensi hanya diizinkan dalam radius {$locationRadius} meter."
                    ], 422);
                }
            }
        }

        $photoPath = null;
        if ($request->hasFile('photo')) {
            $photoPath = $this->compressAndStoreImage($request->file('photo'), "attendances/{$employee->tenant_id}/" . now('Asia/Jakarta')->format('Y-m'));
        }

        // Hitung menit kerja
        $clockIn = \Carbon\Carbon::parse($attendance->date)->setTimeFromTimeString($attendance->clock_in);
        $workMinutes = now('Asia/Jakarta')->diffInMinutes($clockIn);

        $updateData = [
            'clock_out'           => now('Asia/Jakarta')->toTimeString(),
            'work_minutes'        => $workMinutes,
        ];
        if (array_key_exists('latitude', $data)) {
            $updateData['clock_out_latitude'] = $data['latitude'];
        }
        if (array_key_exists('longitude', $data)) {
            $updateData['clock_out_longitude'] = $data['longitude'];
        }
        if ($photoPath) {
            $updateData['clock_out_photo'] = $photoPath;
        }

        $attendance->update($updateData);

        return response()->json(['message' => 'Absen keluar berhasil.']);
    }

    public function generatePayroll(Request $request, PayrollService $payrollService)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('employee_create', $user->custom_permissions)) {
                abort(403, 'Anda tidak memiliki akses untuk membuat payroll karyawan.');
            }
        }
        $data = $request->validate([
            'branch_id' => 'required|exists:branches,id',
            'period'    => 'required|date_format:Y-m',
        ]);

        // Cek otorisasi branch
        $branch = \App\Models\Branch::findOrFail($data['branch_id']);
        abort_if($branch->tenant_id !== $user->tenant_id, 403);

        $results = $payrollService->generateBulk($data['branch_id'], $data['period']);
        return response()->json(['message' => 'Payroll berhasil di-generate.', 'results' => $results]);
    }

    public function payrolls(Request $request)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('employee_view', $user->custom_permissions)) {
                abort(403, 'Anda tidak memiliki akses ke data payroll karyawan.');
            }
        }
        $tenantId = $user->tenant_id;
        $branchId = $request->user()->branch_id ?? $request->branch_id;

        $payrolls = Payroll::with(['employee:id,name,employee_code,position,bank_name,bank_account', 'branch:id,name'])
            ->where('tenant_id', $tenantId)
            ->when($branchId, fn($q) => $q->where('branch_id', $branchId))
            ->when($request->period, fn($q) => $q->where('period', $request->period))
            ->when($request->status, fn($q) => $q->where('status', $request->status))
            ->latest()->paginate($request->per_page ?? 20);

        return response()->json($payrolls);
    }

    /**
     * Hitung jarak dua koordinat GPS dengan rumus Haversine (dalam meter).
     */
    private function haversineDistance(float $lat1, float $lng1, float $lat2, float $lng2): int
    {
        $earthRadius = 6371000; // meter
        $dLat = deg2rad($lat2 - $lat1);
        $dLng = deg2rad($lng2 - $lng1);
        $a = sin($dLat / 2) * sin($dLat / 2)
           + cos(deg2rad($lat1)) * cos(deg2rad($lat2))
           * sin($dLng / 2) * sin($dLng / 2);
        $c = 2 * atan2(sqrt($a), sqrt(1 - $a));
        return (int) round($earthRadius * $c);
    }

    /**
     * Kompres dan resize gambar sebelum disimpan (max width/height 800px, quality 70%).
     */
    private function compressAndStoreImage($uploadedFile, $folder)
    {
        $tempPath = $uploadedFile->getRealPath();
        
        // Dapatkan informasi gambar
        $info = getimagesize($tempPath);
        if (!$info) {
            // Jika bukan gambar yang valid, simpan secara normal
            return $uploadedFile->store($folder, 'public');
        }

        $mime = $info['mime'];
        switch ($mime) {
            case 'image/jpeg':
            case 'image/jpg':
                $srcImg = imagecreatefromjpeg($tempPath);
                break;
            case 'image/png':
                $srcImg = imagecreatefrompng($tempPath);
                break;
            case 'image/webp':
                $srcImg = imagecreatefromwebp($tempPath);
                break;
            default:
                // Format lain, simpan secara normal
                return $uploadedFile->store($folder, 'public');
        }

        if (!$srcImg) {
            return $uploadedFile->store($folder, 'public');
        }

        // Resolusi target maksimal 800px
        $maxDimension = 800;
        $width = $info[0];
        $height = $info[1];

        if ($width > $maxDimension || $height > $maxDimension) {
            if ($width > $height) {
                $newWidth = $maxDimension;
                $newHeight = (int) round(($height / $width) * $maxDimension);
            } else {
                $newHeight = $maxDimension;
                $newWidth = (int) round(($width / $height) * $maxDimension);
            }
        } else {
            $newWidth = $width;
            $newHeight = $height;
        }

        // Buat canvas gambar baru
        $dstImg = imagecreatetruecolor($newWidth, $newHeight);
        
        // Menjaga transparansi untuk PNG
        if ($mime == 'image/png') {
            imagealphablending($dstImg, false);
            imagesavealpha($dstImg, true);
        }

        // Resample/Resize gambar
        imagecopyresampled($dstImg, $srcImg, 0, 0, 0, 0, $newWidth, $newHeight, $width, $height);

        // Buat nama file unik
        $fileName = uniqid() . '.jpg';
        $relativeFolder = "public/{$folder}";
        
        // Buat folder jika belum ada
        if (!\Illuminate\Support\Facades\Storage::exists($relativeFolder)) {
            \Illuminate\Support\Facades\Storage::makeDirectory($relativeFolder);
        }

        // Simpan sebagai JPEG berkualitas 70% ke storage disk 'public'
        $fullPath = storage_path("app/public/{$folder}/" . $fileName);
        imagejpeg($dstImg, $fullPath, 70);

        // Bebaskan memori
        imagedestroy($srcImg);
        imagedestroy($dstImg);

        return "{$folder}/" . $fileName;
    }
}
