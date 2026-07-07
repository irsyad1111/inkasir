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
        Schema::table('tenants', function (Blueprint $table) {
            $table->string('withdraw_bank_name')->nullable()->after('qris_balance');
            $table->string('withdraw_bank_account_number')->nullable()->after('withdraw_bank_name');
            $table->string('withdraw_bank_account_name')->nullable()->after('withdraw_bank_account_number');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('tenants', function (Blueprint $table) {
            $table->dropColumn(['withdraw_bank_name', 'withdraw_bank_account_number', 'withdraw_bank_account_name']);
        });
    }
};
