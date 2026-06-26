<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     * Karena SQLite tidak support ALTER COLUMN untuk mengubah enum,
     * kita ubah kolom method menjadi string (lebih fleksibel) dan
     * tetap menjaga backward-compatibility dengan nilai lama.
     */
    public function up(): void
    {
        // SQLite tidak support ALTER COLUMN langsung.
        // Solusi: ubah constraint di level aplikasi (ubah kolom ke string).
        // Untuk SQLite, kita perlu recreate tabel atau skip ALTER jika sudah string.

        $dbDriver = DB::getDriverName();

        if ($dbDriver === 'sqlite') {
            // SQLite: buat tabel baru dengan kolom method sebagai string, copy data, drop lama, rename
            // Tapi kalau tabel sudah ada dan ada data, ini berbahaya.
            // Solusi paling aman untuk SQLite: gunakan raw SQL untuk rebuild table.
            DB::statement('PRAGMA foreign_keys = OFF');

            // Buat tabel temp dengan method sebagai string
            DB::statement("
                CREATE TABLE transaction_payments_new (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    transaction_id INTEGER NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
                    method VARCHAR(50) NOT NULL,
                    amount DECIMAL(12,2) NOT NULL,
                    reference VARCHAR(255) NULL,
                    card_type VARCHAR(255) NULL,
                    bank_name VARCHAR(255) NULL,
                    payment_data TEXT NULL,
                    created_at DATETIME NULL,
                    updated_at DATETIME NULL
                )
            ");

            // Salin data lama
            DB::statement("
                INSERT INTO transaction_payments_new
                SELECT id, transaction_id, method, amount, reference, card_type, bank_name, payment_data, created_at, updated_at
                FROM transaction_payments
            ");

            // Hapus tabel lama
            DB::statement('DROP TABLE transaction_payments');

            // Rename tabel baru
            DB::statement('ALTER TABLE transaction_payments_new RENAME TO transaction_payments');

            DB::statement('PRAGMA foreign_keys = ON');
        } else {
            // MySQL/PostgreSQL: ALTER COLUMN langsung
            Schema::table('transaction_payments', function (Blueprint $table) {
                $table->string('method', 50)->change();
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Balik ke enum asli (hanya untuk non-SQLite)
        if (DB::getDriverName() !== 'sqlite') {
            Schema::table('transaction_payments', function (Blueprint $table) {
                $table->enum('method', ['cash', 'card', 'qris', 'transfer', 'member_point', 'voucher', 'ppob'])->change();
            });
        }
    }
};
