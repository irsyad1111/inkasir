<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('subscription_plans', function (Blueprint $table) {
            // Separate AI product scan feature from AI analyst (report analysis)
            $table->boolean('has_ai_product_scan')->default(false)->after('has_ai_analyst');
        });
    }

    public function down(): void
    {
        Schema::table('subscription_plans', function (Blueprint $table) {
            $table->dropColumn('has_ai_product_scan');
        });
    }
};
