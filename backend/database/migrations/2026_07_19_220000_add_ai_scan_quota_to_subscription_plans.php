<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('subscription_plans', function (Blueprint $table) {
            // -1 = unlimited, 0 = no access, >0 = quota per month
            $table->integer('max_ai_scan_monthly')->default(0)->after('has_ai_analyst');
        });
    }

    public function down(): void
    {
        Schema::table('subscription_plans', function (Blueprint $table) {
            $table->dropColumn('max_ai_scan_monthly');
        });
    }
};
