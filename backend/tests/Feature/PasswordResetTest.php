<?php

namespace Tests\Feature;

use App\Models\OtpVerification;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class PasswordResetTest extends TestCase
{
    use RefreshDatabase;

    public function test_send_otp_fails_for_unregistered_email()
    {
        $response = $this->postJson('/api/public/otp/send', [
            'identifier' => 'nonexistent@example.com',
            'channel'    => 'email',
            'purpose'    => 'reset_password',
        ]);

        $response->assertStatus(404)
            ->assertJson([
                'message' => 'Email atau nomor WhatsApp tidak terdaftar di sistem.',
            ]);
    }

    public function test_send_otp_success_for_registered_user_email()
    {
        $tenant = Tenant::create([
            'name'  => 'Toko Test',
            'slug'  => 'toko-test',
            'email' => 'registered@example.com',
            'phone' => '081234567890',
        ]);

        $user = User::create([
            'name'      => 'Owner Test',
            'email'     => 'registered@example.com',
            'phone'     => '081234567890',
            'password'  => Hash::make('password123'),
            'tenant_id' => $tenant->id,
        ]);

        $response = $this->postJson('/api/public/otp/send', [
            'identifier' => 'registered@example.com',
            'channel'    => 'email',
            'purpose'    => 'reset_password',
        ]);

        $response->assertStatus(200);

        $this->assertDatabaseHas('otp_verifications', [
            'identifier' => 'registered@example.com',
            'purpose'    => 'reset_password',
        ]);
    }

    public function test_reset_password_success()
    {
        $tenant = Tenant::create([
            'name'  => 'Toko Test',
            'slug'  => 'toko-test',
            'email' => 'registered@example.com',
            'phone' => '081234567890',
        ]);

        $user = User::create([
            'name'      => 'Owner Test',
            'email'     => 'registered@example.com',
            'phone'     => '081234567890',
            'password'  => Hash::make('oldpassword123'),
            'tenant_id' => $tenant->id,
        ]);

        // Mock an OTP verification entry
        OtpVerification::create([
            'identifier' => 'registered@example.com',
            'channel'    => 'email',
            'code'       => '123456',
            'purpose'    => 'reset_password',
            'is_used'    => false,
            'expires_at' => now()->addMinutes(5),
        ]);

        $response = $this->postJson('/api/public/reset-password', [
            'identifier'            => 'registered@example.com',
            'channel'               => 'email',
            'code'                  => '123456',
            'password'              => 'newpassword123',
            'password_confirmation' => 'newpassword123',
        ]);

        $response->assertStatus(200)
            ->assertJson([
                'message' => 'Password Anda berhasil diperbarui. Silakan login kembali dengan password baru Anda.',
            ]);

        $user->refresh();
        $this->assertTrue(Hash::check('newpassword123', $user->password));
    }
}
