<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('stocks', function (Blueprint $table) {
            // Drop foreign keys first so MySQL allows dropping the index
            $table->dropForeign(['product_id']);
            $table->dropForeign(['branch_id']);

            // Ubah unique constraint: product+branch+variant
            $table->dropUnique(['product_id', 'branch_id']);
            
            // Null = stok milik produk, diisi = stok milik varian
            $table->foreignId('variant_id')->nullable()->after('product_id')
                ->constrained('product_variants')->nullOnDelete();

            $table->unique(['product_id', 'branch_id', 'variant_id']);

            // Re-add foreign keys
            $table->foreign('product_id')->references('id')->on('products')->cascadeOnDelete();
            $table->foreign('branch_id')->references('id')->on('branches')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('stocks', function (Blueprint $table) {
            $table->dropForeign(['variant_id']);
            $table->dropForeign(['product_id']);
            $table->dropForeign(['branch_id']);

            $table->dropUnique(['product_id', 'branch_id', 'variant_id']);
            $table->dropColumn('variant_id');

            $table->unique(['product_id', 'branch_id']);
            $table->foreign('product_id')->references('id')->on('products')->cascadeOnDelete();
            $table->foreign('branch_id')->references('id')->on('branches')->cascadeOnDelete();
        });
    }
};
