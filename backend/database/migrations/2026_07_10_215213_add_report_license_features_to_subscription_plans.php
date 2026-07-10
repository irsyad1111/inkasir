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
            $table->boolean('has_report_sales')->default(true)->after('has_cash_reconciliation');
            $table->boolean('has_report_po')->default(true)->after('has_report_sales');
            $table->boolean('has_report_loyalty')->default(true)->after('has_report_po');
            $table->boolean('has_report_finance')->default(true)->after('has_report_loyalty');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('subscription_plans', function (Blueprint $table) {
            $table->dropColumn(['has_report_sales', 'has_report_po', 'has_report_loyalty', 'has_report_finance']);
        });
    }
};
