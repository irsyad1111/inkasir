<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('subscription_plans', function (Blueprint $table) {
            $table->boolean('has_custom_layout')->default(false)->after('has_multi_branch');
            $table->boolean('has_wa_notification')->default(false)->after('has_custom_layout');
            $table->boolean('has_fnb_features')->default(false)->after('has_wa_notification');
            $table->boolean('has_ai_analyst')->default(false)->after('has_fnb_features');
        });
    }

    public function down(): void
    {
        Schema::table('subscription_plans', function (Blueprint $table) {
            $table->dropColumn(['has_custom_layout', 'has_wa_notification', 'has_fnb_features', 'has_ai_analyst']);
        });
    }
};
