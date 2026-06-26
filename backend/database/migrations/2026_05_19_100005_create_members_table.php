<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('members', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->string('member_code')->nullable();
            $table->string('name');
            $table->string('phone')->nullable();
            $table->string('email')->nullable();
            $table->date('birthdate')->nullable();
            $table->enum('gender', ['male', 'female', 'other'])->nullable();
            $table->text('address')->nullable();
            $table->string('photo')->nullable();
            $table->string('tier')->default('bronze');
            $table->decimal('total_points', 12, 2)->default(0);
            $table->decimal('total_spent', 12, 2)->default(0);
            $table->integer('total_transactions')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamp('joined_at')->nullable();
            $table->timestamps();
            $table->softDeletes();
            $table->unique(['tenant_id', 'member_code']);
            $table->index(['tenant_id', 'phone']);
        });

        Schema::create('member_tiers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->string('name'); // Bronze, Silver, Gold, Platinum
            $table->string('color', 7)->default('#CD7F32');
            $table->decimal('min_points', 12, 2)->default(0);
            $table->decimal('min_spent', 12, 2)->default(0);
            $table->decimal('discount_rate', 5, 2)->default(0); // % diskon otomatis
            $table->json('benefits')->nullable();
            $table->integer('sort_order')->default(0);
            $table->timestamps();
        });

        Schema::create('member_point_configs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->boolean('is_enabled')->default(false);
            $table->enum('earn_type', ['per_transaction', 'per_amount', 'per_count'])->default('per_amount');
            // per_amount: setiap X rupiah = 1 poin
            // per_transaction: setiap transaksi = X poin
            // per_count: setiap N transaksi = X poin
            $table->decimal('earn_value', 12, 2)->default(10000); // setiap 10.000 = 1 poin
            $table->decimal('earn_point', 12, 2)->default(1); // poin yang didapat
            $table->integer('earn_every_n_count')->default(1); // untuk per_count
            $table->decimal('min_transaction', 12, 2)->default(0);
            $table->decimal('redeem_rate', 12, 2)->default(1000); // 1 poin = 1000 rupiah
            $table->integer('point_expiry_days')->default(0); // 0 = tidak expired
            $table->boolean('allow_redeem')->default(true);
            $table->decimal('max_redeem_percent', 5, 2)->default(100);
            $table->timestamps();
        });

        Schema::create('member_points', function (Blueprint $table) {
            $table->id();
            $table->foreignId('member_id')->constrained()->cascadeOnDelete();
            $table->foreignId('transaction_id')->nullable();
            $table->enum('type', ['earn', 'redeem', 'expire', 'adjust', 'bonus']);
            $table->decimal('points', 12, 2);
            $table->decimal('balance_before', 12, 2);
            $table->decimal('balance_after', 12, 2);
            $table->timestamp('expired_at')->nullable();
            $table->string('notes')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('member_points');
        Schema::dropIfExists('member_point_configs');
        Schema::dropIfExists('member_tiers');
        Schema::dropIfExists('members');
    }
};
