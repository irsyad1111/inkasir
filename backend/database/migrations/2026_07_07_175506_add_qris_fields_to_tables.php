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
            $table->boolean('has_shared_qris')->default(false)->after('has_ai_analyst');
        });

        Schema::table('tenants', function (Blueprint $table) {
            $table->string('qris_status')->default('unverified')->after('ppob_balance'); // unverified, pending, approved, rejected
            $table->decimal('qris_balance', 15, 2)->default(0.00)->after('qris_status');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('subscription_plans', function (Blueprint $table) {
            $table->dropColumn('has_shared_qris');
        });

        Schema::table('tenants', function (Blueprint $table) {
            $table->dropColumn(['qris_status', 'qris_balance']);
        });
    }
};
