<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Tambah kolom queue_number untuk nomor antrian F&B.
     * Nomor antrian bersifat per-cabang, per-hari, di-reset otomatis setiap hari.
     */
    public function up(): void
    {
        Schema::table('transactions', function (Blueprint $table) {
            // Nomor antrian untuk usaha F&B (Takeaway / Dine-in)
            // Nullable — hanya diisi jika order_type != null (F&B mode)
            $table->unsignedSmallInteger('queue_number')->nullable()->after('table_number');
        });
    }

    public function down(): void
    {
        Schema::table('transactions', function (Blueprint $table) {
            $table->dropColumn('queue_number');
        });
    }
};
