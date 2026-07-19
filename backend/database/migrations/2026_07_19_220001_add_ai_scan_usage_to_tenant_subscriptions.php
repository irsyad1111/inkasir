<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tenant_subscriptions', function (Blueprint $table) {
            $table->integer('ai_scan_used')->default(0)->after('paid_at');
            $table->timestamp('ai_scan_reset_at')->nullable()->after('ai_scan_used');
        });
    }

    public function down(): void
    {
        Schema::table('tenant_subscriptions', function (Blueprint $table) {
            $table->dropColumn(['ai_scan_used', 'ai_scan_reset_at']);
        });
    }
};
