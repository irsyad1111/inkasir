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
            $table->string('xendit_sub_account_id')->nullable()->after('qris_balance');
            $table->string('xendit_sub_account_status')->default('unregistered')->after('xendit_sub_account_id');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('tenants', function (Blueprint $table) {
            $table->dropColumn(['xendit_sub_account_id', 'xendit_sub_account_status']);
        });
    }
};
