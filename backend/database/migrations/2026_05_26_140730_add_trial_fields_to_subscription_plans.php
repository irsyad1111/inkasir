<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('subscription_plans', function (Blueprint $table) {
            // Apakah paket ini menawarkan periode trial gratis?
            $table->boolean('has_trial')->default(false)->after('is_active');
            // Berapa hari masa trial yang diberikan (default 14 hari)
            $table->unsignedInteger('trial_days')->default(14)->after('has_trial');
        });
    }

    public function down(): void
    {
        Schema::table('subscription_plans', function (Blueprint $table) {
            $table->dropColumn(['has_trial', 'trial_days']);
        });
    }
};
