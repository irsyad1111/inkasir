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
        if (Schema::hasTable('product_variants')) {
            Schema::table('product_variants', function (Blueprint $table) {
                if (!Schema::hasColumn('product_variants', 'barcode')) {
                    $table->string('barcode')->nullable()->after('sku');
                }
                if (!Schema::hasColumn('product_variants', 'track_stock')) {
                    $table->boolean('track_stock')->default(false)->after('price');
                }
                if (!Schema::hasColumn('product_variants', 'initial_stock')) {
                    $table->decimal('initial_stock', 12, 3)->default(0)->after('track_stock');
                }
            });
        }

        if (Schema::hasTable('stocks')) {
            Schema::table('stocks', function (Blueprint $table) {
                if (!Schema::hasColumn('stocks', 'variant_id')) {
                    $table->foreignId('variant_id')
                        ->nullable()
                        ->after('product_id')
                        ->constrained('product_variants')
                        ->cascadeOnDelete();
                }
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (Schema::hasTable('stocks')) {
            Schema::table('stocks', function (Blueprint $table) {
                if (Schema::hasColumn('stocks', 'variant_id')) {
                    $table->dropForeign(['variant_id']);
                    $table->dropColumn('variant_id');
                }
            });
        }

        if (Schema::hasTable('product_variants')) {
            Schema::table('product_variants', function (Blueprint $table) {
                $columns = [];
                if (Schema::hasColumn('product_variants', 'barcode')) {
                    $columns[] = 'barcode';
                }
                if (Schema::hasColumn('product_variants', 'track_stock')) {
                    $columns[] = 'track_stock';
                }
                if (Schema::hasColumn('product_variants', 'initial_stock')) {
                    $columns[] = 'initial_stock';
                }
                if (count($columns) > 0) {
                    $table->dropColumn($columns);
                }
            });
        }
    }
};
