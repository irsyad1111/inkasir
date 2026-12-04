<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;

use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('user:create-store {--email=} {--role=admin} {--name=} {--password=password123} {--pin=123456}', function () {
    $tenant = \App\Models\Tenant::first();
    if (!$tenant) {
        $this->error('No tenant found in database.');
        return 1;
    }
    $branch = \App\Models\Branch::where('tenant_id', $tenant->id)->first();
    if (!$branch) {
        $branch = \App\Models\Branch::create([
            'tenant_id' => $tenant->id,
            'code' => 'MAIN',
            'name' => 'Cabang Utama',
            'is_main' => true,
            'is_active' => true,
        ]);
    }

    $email = $this->option('email') ?: 'owner@pos-system.id';
    $name = $this->option('name') ?: 'Owner ' . $tenant->name;
    $password = $this->option('password') ?: 'password123';
    $pin = $this->option('pin') ?: '123456';
    $roleName = $this->option('role') ?: 'admin';

    $user = \App\Models\User::updateOrCreate(
        ['email' => $email],
        [
            'name' => $name,
            'password' => \Illuminate\Support\Facades\Hash::make($password),
            'pin' => $pin,
            'status' => 'active',
            'tenant_id' => $tenant->id,
            'branch_id' => $branch->id,
        ]
    );
    $user->syncRoles([$roleName]);

    $this->info("User toko berhasil dibuat/diperbarui:");
    $this->info(" - Tenant: {$tenant->name} (ID: {$tenant->id})");
    $this->info(" - Cabang: {$branch->name} (ID: {$branch->id})");
    $this->info(" - Nama  : {$user->name}");
    $this->info(" - Email : {$user->email}");
    $this->info(" - Pass  : {$password}");
    $this->info(" - PIN   : {$pin}");
    $this->info(" - Role  : {$roleName}");
    return 0;
});

Schedule::command('app:send-subscription-reminders')->daily();
