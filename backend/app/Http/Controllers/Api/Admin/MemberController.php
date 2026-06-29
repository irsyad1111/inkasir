<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Member;
use App\Models\MemberOtp;
use App\Models\MemberPointConfig;
use App\Models\MemberTier;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class MemberController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || (!in_array('crm_view', $user->custom_permissions) && !in_array('pos_access', $user->custom_permissions))) {
                abort(403, 'Anda tidak memiliki akses ke data member.');
            }
        }
        $tenantId = $user->tenant_id;
        
        $members = Member::where('tenant_id', $tenantId)
            ->when($request->search, function ($query, $search) {
                $query->where('name', 'like', "%{$search}%")
                      ->orWhere('phone', 'like', "%{$search}%")
                      ->orWhere('member_code', 'like', "%{$search}%");
            })
            ->latest()
            ->paginate($request->per_page ?? 20);

        return response()->json($members);
    }

    public function store(Request $request)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || (!in_array('crm_create', $user->custom_permissions) && !in_array('pos_access', $user->custom_permissions))) {
                abort(403, 'Anda tidak memiliki akses untuk menambah member.');
            }
        }
        $tenantId = $user->tenant_id;
        if (!$tenantId) {
            $emp = \App\Models\Employee::where('user_id', $request->user()->id)->first();
            $tenantId = $emp?->tenant_id;
        }

        $isPos = $request->is('*pos/*');

        $rules = [
            'name' => 'required|string|max:150',
            'phone' => 'required|string|max:20|unique:members,phone,NULL,id,tenant_id,' . $tenantId,
            'email' => 'nullable|email|max:100',
            'gender' => 'nullable|in:M,F',
            'address' => 'nullable|string',
            'birthdate' => 'nullable|date',
            'is_active' => 'boolean',
        ];

        if ($isPos) {
            $rules['otp_code'] = 'required|string|size:6';
        }

        $data = $request->validate($rules);

        if ($isPos) {
            $phone = preg_replace('/[^0-9]/', '', $data['phone']);
            if (str_starts_with($phone, '0')) {
                $phone = '62' . substr($phone, 1);
            } elseif (str_starts_with($phone, '8')) {
                $phone = '62' . $phone;
            }

            $cachedOtp = \Illuminate\Support\Facades\Cache::get('reg_otp_' . $tenantId . '_' . $phone);
            if (!$cachedOtp || $cachedOtp !== $data['otp_code']) {
                return response()->json(['message' => 'Kode OTP tidak valid atau telah kedaluwarsa.'], 422);
            }

            // Hapus dari cache
            \Illuminate\Support\Facades\Cache::forget('reg_otp_' . $tenantId . '_' . $phone);
            $data['phone'] = $phone;
            unset($data['otp_code']);
        }

        $data['tenant_id'] = $tenantId;
        $data['member_code'] = Member::generateCode($tenantId);
        $data['joined_at'] = now();
        $data['total_points'] = 0;
        $data['total_spent'] = 0;
        $data['total_transactions'] = 0;
        $data['tier'] = 'Bronze'; // Default tier

        $member = Member::create($data);

        return response()->json(['message' => 'Member berhasil ditambahkan.', 'member' => $member], 201);
    }

    public function show(Request $request, Member $member)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || (!in_array('crm_view', $user->custom_permissions) && !in_array('pos_access', $user->custom_permissions))) {
                abort(403, 'Anda tidak memiliki akses ke data member.');
            }
        }
        if ($member->tenant_id !== $user->tenant_id) abort(403);
        return response()->json($member->load('points'));
    }

    public function update(Request $request, Member $member)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('crm_edit', $user->custom_permissions)) {
                abort(403, 'Anda tidak memiliki akses untuk mengubah member.');
            }
        }
        if ($member->tenant_id !== $user->tenant_id) abort(403);

        $data = $request->validate([
            'name' => 'sometimes|string|max:150',
            'phone' => 'sometimes|string|max:20|unique:members,phone,' . $member->id . ',id,tenant_id,' . $member->tenant_id,
            'email' => 'nullable|email|max:100',
            'gender' => 'nullable|in:M,F',
            'address' => 'nullable|string',
            'birthdate' => 'nullable|date',
            'is_active' => 'boolean',
            'tier' => 'nullable|string',
        ]);

        $member->update($data);

        return response()->json(['message' => 'Data Member berhasil diperbarui.', 'member' => $member]);
    }

    public function destroy(Request $request, Member $member)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('crm_delete', $user->custom_permissions)) {
                abort(403, 'Anda tidak memiliki akses untuk menghapus member.');
            }
        }
        if ($member->tenant_id !== $user->tenant_id) abort(403);
        $member->delete();
        return response()->json(['message' => 'Member berhasil dihapus.']);
    }

    public function findByPhone(Request $request)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || (!in_array('crm_view', $user->custom_permissions) && !in_array('pos_access', $user->custom_permissions))) {
                abort(403, 'Anda tidak memiliki akses ke data member.');
            }
        }
        $tenantId = $user->tenant_id;
        if (!$tenantId) {
            $emp = \App\Models\Employee::where('user_id', $user->id)->first();
            $tenantId = $emp?->tenant_id;
        }
        $request->validate(['phone' => 'required|string']);
        
        $member = Member::where('tenant_id', $tenantId)->where('phone', $request->phone)->first();
        if (!$member) return response()->json(['message' => 'Member tidak ditemukan'], 404);
        
        return response()->json($member);
    }

    // --- Points & Tiers ---

    public function pointHistory(Request $request, Member $member)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || (!in_array('loyalty_view', $user->custom_permissions) && !in_array('pos_access', $user->custom_permissions))) {
                abort(403, 'Anda tidak memiliki akses ke riwayat poin.');
            }
        }
        if ($member->tenant_id !== $user->tenant_id) abort(403);
        return response()->json($member->points()->latest()->paginate(10));
    }

    public function adjustPoints(Request $request, Member $member)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('loyalty_manage', $user->custom_permissions)) {
                abort(403, 'Anda tidak memiliki akses untuk menyesuaikan poin.');
            }
        }
        if ($member->tenant_id !== $user->tenant_id) abort(403);
        
        $request->validate([
            'amount' => 'required|numeric',
            'type' => 'required|in:earn,redeem,adjust',
            'notes' => 'nullable|string'
        ]);

        DB::transaction(function () use ($request, $member) {
            $member->points()->create([
                'tenant_id' => $member->tenant_id,
                'points' => $request->amount,
                'type' => $request->type,
                'notes' => $request->notes,
                'source_type' => 'manual',
            ]);

            $member->total_points += $request->amount;
            $member->save();
        });

        return response()->json(['message' => 'Poin berhasil disesuaikan', 'total_points' => $member->total_points]);
    }

    public function pointConfig(Request $request)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('loyalty_manage', $user->custom_permissions)) {
                abort(403, 'Anda tidak memiliki akses ke konfigurasi loyalty.');
            }
        }
        $tenantId = $user->tenant_id;
        if (!$tenantId) {
            $emp = \App\Models\Employee::where('user_id', $user->id)->first();
            $tenantId = $emp?->tenant_id;
        }
        $config = MemberPointConfig::firstOrCreate(
            ['tenant_id' => $tenantId],
            [
                'is_enabled' => false,
                'earn_type' => 'per_amount',
                'earn_value' => 10000,
                'earn_point' => 1,
                'earn_every_n_count' => 1,
                'min_transaction' => 0,
                'redeem_rate' => 1000,
                'point_expiry_days' => 0,
                'allow_redeem' => true,
                'max_redeem_percent' => 100,
            ]
        );
        return response()->json($config);
    }

    public function updatePointConfig(Request $request)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('loyalty_manage', $user->custom_permissions)) {
                abort(403, 'Anda tidak memiliki akses ke konfigurasi loyalty.');
            }
        }
        $tenantId = $user->tenant_id;
        if (!$tenantId) {
            $emp = \App\Models\Employee::where('user_id', $user->id)->first();
            $tenantId = $emp?->tenant_id;
        }
        
        $data = $request->validate([
            'is_enabled' => 'boolean',
            'earn_type' => 'string|in:per_transaction,per_amount,per_count',
            'earn_value' => 'numeric|min:0',
            'earn_point' => 'numeric|min:0',
            'earn_every_n_count' => 'integer|min:1',
            'min_transaction' => 'numeric|min:0',
            'redeem_rate' => 'numeric|min:0',
            'point_expiry_days' => 'integer|min:0',
            'allow_redeem' => 'boolean',
            'max_redeem_percent' => 'numeric|min:0|max:100',
        ]);
        
        $config = MemberPointConfig::updateOrCreate(
            ['tenant_id' => $tenantId],
            $data
        );
        
        return response()->json(['message' => 'Konfigurasi Poin diperbarui', 'config' => $config]);
    }

    public function tiers(Request $request)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || (!in_array('loyalty_view', $user->custom_permissions) && !in_array('pos_access', $user->custom_permissions))) {
                abort(403, 'Anda tidak memiliki akses ke data tier loyalty.');
            }
        }
        $tenantId = $user->tenant_id;
        $tiers = MemberTier::where('tenant_id', $tenantId)->orderBy('min_spent', 'asc')->get();
        return response()->json($tiers);
    }

    public function saveTier(Request $request, $tierId = null)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || !in_array('loyalty_manage', $user->custom_permissions)) {
                abort(403, 'Anda tidak memiliki akses ke konfigurasi loyalty.');
            }
        }
        $tenantId = $user->tenant_id;
        $data = $request->validate([
            'name' => 'required|string',
            'color' => 'required|string',
            'min_points' => 'required|numeric',
            'min_spent' => 'required|numeric',
            'discount_rate' => 'required|numeric|min:0|max:100',
        ]);
        $data['tenant_id'] = $tenantId;

        if ($tierId) {
            $tier = MemberTier::where('tenant_id', $tenantId)->findOrFail($tierId);
            $tier->update($data);
        } else {
            MemberTier::create($data);
        }
        
        return response()->json(['message' => 'Tier berhasil disimpan']);
    }


    /**
     * Kirim OTP WhatsApp ke member untuk validasi penukaran poin.
     */
    public function sendPointOtp(Request $request, Member $member)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || (!in_array('loyalty_view', $user->custom_permissions) && !in_array('pos_access', $user->custom_permissions))) {
                abort(403, 'Anda tidak memiliki akses ke verifikasi OTP poin.');
            }
        }
        $tenantId = $user->tenant_id;
        if (!$tenantId) {
            $emp = \App\Models\Employee::where('user_id', $request->user()->id)->first();
            $tenantId = $emp?->tenant_id;
        }

        if ($member->tenant_id !== $tenantId) abort(403);

        if (empty($member->phone)) {
            return response()->json(['message' => 'Nomor WhatsApp member tidak terdaftar.'], 422);
        }

        // Hapus OTP lama yang belum dipakai untuk member ini
        MemberOtp::where('member_id', $member->id)
            ->whereNull('used_at')
            ->delete();

        // Generate kode OTP 6 digit
        $otpCode = str_pad(random_int(100000, 999999), 6, '0', STR_PAD_LEFT);

        $otp = MemberOtp::create([
            'tenant_id'  => $tenantId,
            'member_id'  => $member->id,
            'otp_code'   => $otpCode,
            'expires_at' => now()->addMinutes(5),
        ]);

        $tenant = \App\Models\Tenant::find($tenantId);
        $settings = $tenant?->settings ?? [];
        $phone = preg_replace('/^0/', '62', preg_replace('/[^0-9]/', '', $member->phone));
        $waMessage = "Halo {$member->name},\n\n"
            . "Kode OTP penukaran poin Anda adalah:\n\n"
            . "*{$otpCode}*\n\n"
            . "Kode berlaku selama *5 menit*.\n"
            . "Jangan bagikan kode ini kepada siapapun.";

        if ($tenant && $tenant->hasModule('inwhatsapp')) {
            $inwhatsappUrl = \App\Models\SystemSetting::getVal('inwhatsapp_url') ?? env('INWHATSAPP_URL', 'http://localhost:5001');
            $inwhatsappApiKey = \App\Models\SystemSetting::getVal('inwhatsapp_api_key') ?? env('INWHATSAPP_API_KEY', 'inwhatsapp_secret');
            $customDelay = $settings['blast_delay'] ?? 5;

            try {
                Http::withHeaders([
                    'Authorization' => $inwhatsappApiKey,
                ])->post(rtrim($inwhatsappUrl, '/') . '/api/send', [
                    'number'    => $phone,
                    'message'   => $waMessage,
                    'delay'     => $customDelay,
                    'sessionId' => 'tenant_' . $tenant->id,
                ]);
            } catch (\Exception $e) {
                Log::error('Gagal kirim OTP WhatsApp via InWhatsApp: ' . $e->getMessage());
            }
        } else {
            // Kirim via Fonnte WhatsApp
            $fonnteToken = $settings['fonnte_token'] ?? '';

            if (empty($fonnteToken)) {
                // Tetap berhasil buat OTP, tapi log peringatan
                Log::warning('Fonnte token tidak dikonfigurasi — OTP tidak terkirim via WhatsApp', [
                    'member_id' => $member->id,
                    'otp'       => $otpCode,
                ]);
                return response()->json([
                    'message' => 'Token WhatsApp belum dikonfigurasi. Gunakan kode OTP yang dicetak di log server (mode debug).',
                    'otp_id'  => $otp->id,
                    'debug_otp' => app()->isLocal() ? $otpCode : null,
                ], 200);
            }

            try {
                Http::withHeaders(['Authorization' => $fonnteToken])
                    ->post('https://api.fonnte.com/send', [
                        'target'      => $phone,
                        'message'     => $waMessage,
                        'countryCode' => '62',
                    ]);
            } catch (\Exception $e) {
                Log::error('Gagal kirim OTP WhatsApp via Fonnte: ' . $e->getMessage());
            }
        }

        return response()->json([
            'message' => 'Kode OTP telah dikirim ke WhatsApp ' . $member->name . ' (' . substr($member->phone, 0, 4) . '****)',
            'otp_id'  => $otp->id,
        ]);
    }

    /**
     * Verifikasi OTP poin yang dimasukkan kasir.
     */
    public function verifyPointOtp(Request $request, Member $member)
    {
        $user = $request->user();
        if (!$user->hasRole('admin') && !$user->hasRole('super_admin')) {
            if (!is_array($user->custom_permissions) || (!in_array('loyalty_view', $user->custom_permissions) && !in_array('pos_access', $user->custom_permissions))) {
                abort(403, 'Anda tidak memiliki akses ke verifikasi OTP poin.');
            }
        }
        $tenantId = $user->tenant_id;
        if (!$tenantId) {
            $emp = \App\Models\Employee::where('user_id', $request->user()->id)->first();
            $tenantId = $emp?->tenant_id;
        }

        if ($member->tenant_id !== $tenantId) abort(403);

        $request->validate([
            'otp_code' => 'required|string|size:6',
        ]);

        $otp = MemberOtp::where('member_id', $member->id)
            ->whereNull('used_at')
            ->where('expires_at', '>', now())
            ->latest()
            ->first();

        if (!$otp) {
            return response()->json(['message' => 'Kode OTP tidak ditemukan atau sudah kedaluwarsa. Minta kode baru.'], 422);
        }

        if ($otp->otp_code !== $request->otp_code) {
            return response()->json(['message' => 'Kode OTP salah. Silakan coba lagi.'], 422);
        }

        // Tandai OTP sudah dipakai
        $otp->update(['used_at' => now()]);

        return response()->json(['message' => 'OTP berhasil diverifikasi. Poin dapat digunakan.', 'verified' => true]);
    }

    /**
     * Kirim WhatsApp ke member (menggunakan Fonnte toko sendiri)
     */
    public function sendWhatsapp(Request $request, Member $member)
    {
        if ($member->tenant_id !== $request->user()->tenant_id) abort(403);

        $request->validate([
            'message' => 'required|string|max:1000',
        ]);

        $tenant = \App\Models\Tenant::find($member->tenant_id);
        if (!$tenant) {
            return response()->json(['message' => 'Tenant tidak ditemukan.'], 404);
        }

        if (!$tenant->hasModule('inwhatsapp')) {
            return response()->json(['message' => 'Modul WhatsApp (InWhatsApp) belum diaktifkan untuk toko Anda. Silakan aktifkan modul terlebih dahulu.'], 403);
        }

        if (empty($member->phone)) {
            return response()->json(['message' => 'Nomor WhatsApp member tidak valid atau kosong.'], 422);
        }

        $inwhatsappUrl = \App\Models\SystemSetting::getVal('inwhatsapp_url') ?? env('INWHATSAPP_URL', 'http://localhost:5001');
        $inwhatsappApiKey = \App\Models\SystemSetting::getVal('inwhatsapp_api_key') ?? env('INWHATSAPP_API_KEY', 'inwhatsapp_secret');
        $settings = $tenant->settings ?? [];
        $customDelay = $settings['blast_delay'] ?? 5;

        try {
            $response = Http::withHeaders([
                'Authorization' => $inwhatsappApiKey,
            ])->post(rtrim($inwhatsappUrl, '/') . '/api/send', [
                'number'    => $member->phone,
                'message'   => $request->message,
                'delay'     => $customDelay,
                'sessionId' => 'tenant_' . $tenant->id,
            ]);

            if ($response->successful()) {
                return response()->json(['message' => 'Pesan WhatsApp berhasil ditambahkan ke antrean InWhatsApp untuk ' . $member->name]);
            } else {
                return response()->json(['message' => 'Gagal mengirim WhatsApp via InWhatsApp: ' . $response->body()], 422);
            }
        } catch (\Exception $e) {
            return response()->json(['message' => 'Error: Gagal menghubungi layanan InWhatsApp. ' . $e->getMessage()], 500);
        }
    }

    /**
     * Check Fonnte connection status for the current tenant.
     */
    public function checkFonnteStatus(Request $request)
    {
        $tenantId = $request->user()->tenant_id;
        if (!$tenantId) {
            $emp = \App\Models\Employee::where('user_id', $request->user()->id)->first();
            $tenantId = $emp?->tenant_id;
        }

        $tenant = \App\Models\Tenant::find($tenantId);
        if (!$tenant) {
            return response()->json(['status' => 'disconnected', 'message' => 'Tenant tidak ditemukan.'], 404);
        }

        if (!$tenant->hasModule('inwhatsapp')) {
            return response()->json([
                'status' => 'disconnected',
                'is_inwhatsapp_active' => false,
                'message' => 'Modul WhatsApp belum diaktifkan.'
            ]);
        }

        $inwhatsappUrl = \App\Models\SystemSetting::getVal('inwhatsapp_url') ?? env('INWHATSAPP_URL', 'http://localhost:5001');

        try {
            $response = Http::get(rtrim($inwhatsappUrl, '/') . '/status', [
                'sessionId' => 'tenant_' . $tenantId,
            ]);

            if ($response->successful()) {
                $resData = $response->json();
                $status = $resData['status'] ?? 'disconnected';
                return response()->json([
                    'status' => $status,
                    'is_inwhatsapp_active' => true,
                    'server_active' => true,
                    'queue_length' => $resData['queue_length'] ?? 0,
                    'qr_available' => $resData['qr_available'] ?? false,
                    'qr_image' => $resData['qr_image'] ?? null,
                    'message' => $status === 'connected' ? 'Terhubung dengan InWhatsApp.' : 'InWhatsApp belum terhubung (disconnected).'
                ]);
            }

            return response()->json([
                'status' => 'disconnected',
                'server_active' => false,
                'message' => 'Gagal menghubungi server InWhatsApp.'
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'status' => 'disconnected',
                'server_active' => false,
                'message' => 'Error: ' . $e->getMessage()
            ], 200); // return 200 so frontend doesn't throw unhandled error and can read the status payload
        }
    }

    public function sendRegistrationOtp(Request $request)
    {
        $user = $request->user();
        $tenantId = $user->tenant_id;
        if (!$tenantId) {
            $emp = \App\Models\Employee::where('user_id', $request->user()->id)->first();
            $tenantId = $emp?->tenant_id;
        }

        $request->validate([
            'phone' => 'required|string|max:20',
        ]);

        $phone = preg_replace('/[^0-9]/', '', $request->phone);
        if (str_starts_with($phone, '0')) {
            $phone = '62' . substr($phone, 1);
        } elseif (str_starts_with($phone, '8')) {
            $phone = '62' . $phone;
        }

        // Cek jika nomor ini sudah menjadi member
        $exists = Member::where('tenant_id', $tenantId)->where('phone', $phone)->exists();
        if ($exists) {
            return response()->json(['message' => 'Nomor WhatsApp ini sudah terdaftar sebagai member.'], 422);
        }

        $otpCode = str_pad(random_int(100000, 999999), 6, '0', STR_PAD_LEFT);
        
        // Simpan ke cache selama 5 menit
        \Illuminate\Support\Facades\Cache::put('reg_otp_' . $tenantId . '_' . $phone, $otpCode, now()->addMinutes(5));

        $tenant = \App\Models\Tenant::find($tenantId);
        $settings = $tenant?->settings ?? [];
        
        $waMessage = "Halo,\n\n"
            . "Kode OTP pendaftaran member baru Anda di *{$tenant->name}* adalah:\n\n"
            . "*{$otpCode}*\n\n"
            . "Kode berlaku selama *5 menit*.\n"
            . "Jangan bagikan kode ini kepada siapapun.";

        if ($tenant && $tenant->hasModule('inwhatsapp')) {
            $inwhatsappUrl = \App\Models\SystemSetting::getVal('inwhatsapp_url') ?? env('INWHATSAPP_URL', 'http://localhost:5001');
            $inwhatsappApiKey = \App\Models\SystemSetting::getVal('inwhatsapp_api_key') ?? env('INWHATSAPP_API_KEY', 'inwhatsapp_secret');
            $customDelay = $settings['blast_delay'] ?? 5;

            try {
                \Illuminate\Support\Facades\Http::withHeaders([
                    'Authorization' => $inwhatsappApiKey,
                ])->post(rtrim($inwhatsappUrl, '/') . '/api/send', [
                    'number'    => $phone,
                    'message'   => $waMessage,
                    'delay'     => $customDelay,
                    'sessionId' => 'tenant_' . $tenant->id,
                ]);
            } catch (\Exception $e) {
                \Log::error('Gagal kirim OTP registrasi member via InWhatsApp: ' . $e->getMessage());
            }
        } else {
            // Kirim via Fonnte
            $fonnteToken = $settings['fonnte_token'] ?? '';
            if (!empty($fonnteToken)) {
                try {
                    \Illuminate\Support\Facades\Http::withHeaders([
                        'Authorization' => $fonnteToken,
                    ])->post('https://api.fonnte.com/send', [
                        'target'      => $phone,
                        'message'     => $waMessage,
                        'countryCode' => '62',
                    ]);
                } catch (\Exception $e) {
                    \Log::error('Gagal kirim OTP registrasi member via Fonnte: ' . $e->getMessage());
                }
            } else {
                \Log::warning('Konfigurasi WA tidak ditemukan. OTP registrasi dicetak di log: ' . $otpCode);
            }
        }

        return response()->json([
            'message' => 'Kode OTP berhasil dikirim ke WhatsApp ' . $phone,
            'debug_otp' => app()->isLocal() ? $otpCode : null,
        ]);
    }
}

