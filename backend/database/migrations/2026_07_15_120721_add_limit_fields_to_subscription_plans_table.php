<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('subscription_plans', function (Blueprint $table) {
            $table->integer('max_transactions_monthly')->default(0)->after('max_products');
            $table->integer('max_report_history_days')->default(0)->after('max_transactions_monthly');
            $table->integer('max_wa_daily_limit')->default(0)->after('max_report_history_days');
            $table->boolean('has_wa_watermark')->default(false)->after('max_wa_daily_limit');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('subscription_plans', function (Blueprint $table) {
            $table->dropColumn([
                'max_transactions_monthly',
                'max_report_history_days',
                'max_wa_daily_limit',
                'has_wa_watermark'
            ]);
        });
    }
};
