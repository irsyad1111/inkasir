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
            $table->boolean('has_product_bundling')->default(false)->after('has_personal_finance');
        });

        // Set Premium Pro to have bundling by default
        \Illuminate\Support\Facades\DB::table('subscription_plans')->where('slug', 'premium')->update([
            'has_product_bundling' => true,
        ]);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('subscription_plans', function (Blueprint $table) {
            $table->dropColumn('has_product_bundling');
        });
    }
};
