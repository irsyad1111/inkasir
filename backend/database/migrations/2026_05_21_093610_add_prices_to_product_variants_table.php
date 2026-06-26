<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('product_variants', function (Blueprint $table) {
            $table->decimal('base_price', 12, 2)->default(0)->after('barcode'); // harga modal
            $table->decimal('sell_price', 12, 2)->default(0)->after('base_price'); // harga jual
        });
    }

    public function down(): void
    {
        Schema::table('product_variants', function (Blueprint $table) {
            $table->dropColumn(['base_price', 'sell_price']);
        });
    }
};
