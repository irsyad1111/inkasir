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
        // 1. Tambah kolom referral ke tabel tenants
        Schema::table('tenants', function (Blueprint $table) {
            $table->foreignId('referred_by_sales_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('referral_code')->nullable()->index();
        });

        // 2. Buat tabel sales_profiles
        Schema::create('sales_profiles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained('users')->onDelete('cascade');
            $table->string('referral_code')->unique()->index();
            $table->string('commission_type')->default('percentage'); // percentage, fixed, flat
            $table->decimal('commission_value', 15, 2)->default(10.00); // 10% atau nominal
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        // 3. Buat tabel sales_commissions
        Schema::create('sales_commissions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sales_id')->constrained('users')->onDelete('cascade');
            $table->foreignId('tenant_id')->constrained('tenants')->onDelete('cascade');
            $table->foreignId('subscription_id')->constrained('tenant_subscriptions')->onDelete('cascade');
            $table->decimal('amount', 15, 2);
            $table->string('status')->default('pending'); // pending, paid
            $table->timestamp('paid_at')->nullable();
            $table->string('payment_receipt')->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('sales_commissions');
        Schema::dropIfExists('sales_profiles');
        
        Schema::table('tenants', function (Blueprint $table) {
            $table->dropForeign(['referred_by_sales_id']);
            $table->dropColumn(['referred_by_sales_id', 'referral_code']);
        });
    }
};
