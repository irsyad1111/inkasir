<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('ppob_categories', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('slug')->unique();
            $table->string('icon')->nullable();
            $table->string('color', 7)->nullable();
            $table->integer('sort_order')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('ppob_products', function (Blueprint $table) {
            $table->id();
            $table->foreignId('category_id')->constrained('ppob_categories');
            $table->string('product_code')->unique(); // kode dari Digiflazz
            $table->string('name');
            $table->string('brand')->nullable();
            $table->string('type')->nullable(); // Prepaid, Postpaid
            $table->string('seller_name')->nullable();
            $table->decimal('base_price', 12, 2)->default(0); // harga dari Digiflazz
            $table->decimal('admin_fee', 12, 2)->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamp('synced_at')->nullable();
            $table->json('raw_data')->nullable();
            $table->timestamps();
        });

        Schema::create('ppob_price_settings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('ppob_product_id')->constrained()->cascadeOnDelete();
            $table->foreignId('tenant_id')->nullable()->constrained()->nullOnDelete(); // null = global
            $table->decimal('sell_price', 12, 2);
            $table->decimal('profit', 12, 2)->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
            $table->unique(['ppob_product_id', 'tenant_id']);
        });

        Schema::create('ppob_transactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained();
            $table->foreignId('branch_id')->constrained();
            $table->foreignId('user_id')->constrained();
            $table->foreignId('transaction_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('ppob_product_id')->constrained();
            $table->string('ref_id')->unique(); // ref_id ke Digiflazz
            $table->string('customer_no'); // nomor pelanggan
            $table->string('customer_name')->nullable();
            $table->decimal('base_price', 12, 2);
            $table->decimal('sell_price', 12, 2);
            $table->decimal('profit', 12, 2)->default(0);
            $table->decimal('admin_fee', 12, 2)->default(0);
            $table->string('serial_number')->nullable(); // SN dari provider
            $table->enum('status', ['pending', 'processing', 'success', 'failed', 'refunded'])->default('pending');
            $table->string('message')->nullable();
            $table->json('response_data')->nullable();
            $table->timestamp('processed_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('ppob_transactions');
        Schema::dropIfExists('ppob_price_settings');
        Schema::dropIfExists('ppob_products');
        Schema::dropIfExists('ppob_categories');
    }
};
