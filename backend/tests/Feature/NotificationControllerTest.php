<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Tenant;
use App\Models\User;
use App\Models\AppNotification;
use App\Services\FirebaseService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class NotificationControllerTest extends TestCase
{
    use RefreshDatabase;

    protected Tenant $tenant;
    protected Branch $branch;
    protected User $superAdmin;
    protected User $regularUser;

    protected function setUp(): void
    {
        parent::setUp();

        // Setup Tenant
        $this->tenant = Tenant::create([
            'name' => 'Test Tenant',
            'slug' => 'test-tenant',
            'email' => 'tenant@test.com',
            'status' => 'active',
            'settings' => []
        ]);

        // Setup Branch
        $this->branch = Branch::create([
            'tenant_id' => $this->tenant->id,
            'name' => 'Main Branch',
            'code' => 'MB001',
            'is_active' => true,
            'is_main' => true
        ]);

        // Setup Super Admin
        $this->superAdmin = User::create([
            'name' => 'Super Admin',
            'email' => 'superadmin@test.com',
            'password' => Hash::make('password'),
            'username' => 'superadmin',
            'status' => 'active'
        ]);
        \Spatie\Permission\Models\Role::firstOrCreate(['name' => 'super_admin', 'guard_name' => 'web']);
        $this->superAdmin->assignRole('super_admin');

        // Setup Regular User
        $this->regularUser = User::create([
            'name' => 'Regular User',
            'email' => 'regular@test.com',
            'password' => Hash::make('password'),
            'tenant_id' => $this->tenant->id,
            'branch_id' => $this->branch->id,
            'username' => 'regularuser',
            'status' => 'active',
            'fcm_token' => 'mock_fcm_token_123'
        ]);
        \Spatie\Permission\Models\Role::firstOrCreate(['name' => 'admin', 'guard_name' => 'web']);
        $this->regularUser->assignRole('admin');
    }

    public function test_superadmin_can_retrieve_notification_history(): void
    {
        AppNotification::create([
            'user_id' => $this->regularUser->id,
            'title' => 'Test Notification 1',
            'body' => 'Body of notification 1'
        ]);

        AppNotification::create([
            'user_id' => null,
            'title' => 'Broadcast Notification',
            'body' => 'Body of broadcast notification'
        ]);

        $response = $this->actingAs($this->superAdmin, 'sanctum')
            ->getJson('/api/super-admin/notifications');

        $response->assertStatus(200)
            ->assertJsonCount(2)
            ->assertJsonFragment(['title' => 'Test Notification 1'])
            ->assertJsonFragment(['title' => 'Broadcast Notification']);
    }

    public function test_superadmin_can_send_broadcast_notification(): void
    {
        // Mock FirebaseService
        $mockFirebase = $this->createMock(FirebaseService::class);
        $mockFirebase->expects($this->once())
            ->method('sendNotification')
            ->with($this->regularUser->fcm_token, 'Alert Title', 'Alert Body', [])
            ->willReturn(['success' => true]);
        $this->app->instance(FirebaseService::class, $mockFirebase);

        $response = $this->actingAs($this->superAdmin, 'sanctum')
            ->postJson('/api/super-admin/notifications/send', [
                'user_id' => null,
                'title' => 'Alert Title',
                'body' => 'Alert Body'
            ]);

        $response->assertStatus(200)
            ->assertJsonFragment(['message' => 'Pengiriman selesai. Berhasil: 1, Gagal: 0']);

        $this->assertDatabaseHas('app_notifications', [
            'user_id' => null,
            'title' => 'Alert Title',
            'body' => 'Alert Body'
        ]);
    }

    public function test_superadmin_can_send_targeted_notification(): void
    {
        // Mock FirebaseService
        $mockFirebase = $this->createMock(FirebaseService::class);
        $mockFirebase->expects($this->once())
            ->method('sendNotification')
            ->with($this->regularUser->fcm_token, 'Target Title', 'Target Body', [])
            ->willReturn(['success' => true]);
        $this->app->instance(FirebaseService::class, $mockFirebase);

        $response = $this->actingAs($this->superAdmin, 'sanctum')
            ->postJson('/api/super-admin/notifications/send', [
                'user_id' => $this->regularUser->id,
                'title' => 'Target Title',
                'body' => 'Target Body'
            ]);

        $response->assertStatus(200)
            ->assertJsonFragment(['message' => 'Notifikasi berhasil dikirim ke ' . $this->regularUser->name]);

        $this->assertDatabaseHas('app_notifications', [
            'user_id' => $this->regularUser->id,
            'title' => 'Target Title',
            'body' => 'Target Body'
        ]);
    }

    public function test_superadmin_can_delete_notification_from_history(): void
    {
        $notification = AppNotification::create([
            'user_id' => $this->regularUser->id,
            'title' => 'Notification to Delete',
            'body' => 'Will be deleted'
        ]);

        $response = $this->actingAs($this->superAdmin, 'sanctum')
            ->deleteJson("/api/super-admin/notifications/{$notification->id}");

        $response->assertStatus(200)
            ->assertJsonFragment(['message' => 'Notifikasi berhasil dihapus dari riwayat.']);

        $this->assertDatabaseMissing('app_notifications', [
            'id' => $notification->id
        ]);
    }

    public function test_user_can_retrieve_own_notifications(): void
    {
        $otherUser = User::create([
            'name' => 'Other User',
            'email' => 'other@test.com',
            'password' => Hash::make('password'),
            'username' => 'otheruser',
            'status' => 'active'
        ]);

        // Targeted to regularUser
        AppNotification::create([
            'user_id' => $this->regularUser->id,
            'title' => 'For Regular User',
            'body' => 'Targeted message'
        ]);

        // Broadcast (user_id = null)
        AppNotification::create([
            'user_id' => null,
            'title' => 'General Broadcast',
            'body' => 'For everyone'
        ]);

        // Targeted to otherUser
        AppNotification::create([
            'user_id' => $otherUser->id,
            'title' => 'For Other User',
            'body' => 'Secret message'
        ]);

        $response = $this->actingAs($this->regularUser, 'sanctum')
            ->getJson('/api/notifications');

        $response->assertStatus(200)
            ->assertJsonCount(2)
            ->assertJsonFragment(['title' => 'For Regular User'])
            ->assertJsonFragment(['title' => 'General Broadcast'])
            ->assertJsonMissing(['title' => 'For Other User']);
    }

    public function test_user_can_mark_notification_as_read(): void
    {
        $notification = AppNotification::create([
            'user_id' => $this->regularUser->id,
            'title' => 'Unread Msg',
            'body' => 'Please read me',
            'read_at' => null
        ]);

        $response = $this->actingAs($this->regularUser, 'sanctum')
            ->postJson("/api/notifications/{$notification->id}/read");

        $response->assertStatus(200)
            ->assertJsonFragment(['message' => 'Notifikasi ditandai sebagai dibaca.']);

        $notification->refresh();
        $this->assertNotNull($notification->read_at);
    }

    public function test_user_can_mark_all_notifications_as_read(): void
    {
        $notif1 = AppNotification::create([
            'user_id' => $this->regularUser->id,
            'title' => 'Unread 1',
            'body' => 'Message 1',
            'read_at' => null
        ]);

        $notif2 = AppNotification::create([
            'user_id' => null, // Broadcast
            'title' => 'Unread 2',
            'body' => 'Message 2',
            'read_at' => null
        ]);

        $response = $this->actingAs($this->regularUser, 'sanctum')
            ->postJson("/api/notifications/read-all");

        $response->assertStatus(200)
            ->assertJsonFragment(['message' => 'Semua notifikasi ditandai sebagai dibaca.']);

        $notif1->refresh();
        $notif2->refresh();

        $this->assertNotNull($notif1->read_at);
        $this->assertNotNull($notif2->read_at);
    }
}
