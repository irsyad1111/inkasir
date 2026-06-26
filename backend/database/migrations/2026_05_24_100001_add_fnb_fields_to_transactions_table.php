<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('transactions', function (Blueprint $table) {
            // Jenis pesanan: dine_in = makan di tempat, takeaway = bawa pulang
            $table->enum('order_type', ['dine_in', 'takeaway'])->nullable()->after('notes');
            // Nomor / label meja (khusus FnB)
            $table->string('table_number', 50)->nullable()->after('order_type');
        });
    }

    public function down(): void
    {
        Schema::table('transactions', function (Blueprint $table) {
            $table->dropColumn(['order_type', 'table_number']);
        });
    }
};
