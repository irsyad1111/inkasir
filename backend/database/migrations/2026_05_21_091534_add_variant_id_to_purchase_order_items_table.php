<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $driver = DB::getDriverName();

        if ($driver === 'sqlite') {
            // SQLite: rebuild table dengan kolom baru
            DB::statement('PRAGMA foreign_keys = OFF');

            DB::statement("
                CREATE TABLE purchase_order_items_new (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    purchase_order_id INTEGER NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
                    product_id INTEGER NOT NULL REFERENCES products(id),
                    variant_id INTEGER NULL REFERENCES product_variants(id) ON DELETE SET NULL,
                    product_name VARCHAR(255) NOT NULL,
                    variant_label VARCHAR(255) NULL,
                    quantity DECIMAL(12,0) NOT NULL,
                    received_quantity DECIMAL(12,0) NOT NULL DEFAULT 0,
                    unit_price DECIMAL(12,2) NOT NULL,
                    discount DECIMAL(12,2) NOT NULL DEFAULT 0,
                    subtotal DECIMAL(12,2) NOT NULL,
                    created_at DATETIME NULL,
                    updated_at DATETIME NULL
                )
            ");

            DB::statement("
                INSERT INTO purchase_order_items_new
                    (id, purchase_order_id, product_id, product_name,
                     quantity, received_quantity, unit_price, discount, subtotal, created_at, updated_at)
                SELECT id, purchase_order_id, product_id, product_name,
                       CAST(quantity AS INTEGER), CAST(received_quantity AS INTEGER),
                       unit_price, discount, subtotal, created_at, updated_at
                FROM purchase_order_items
            ");

            DB::statement('DROP TABLE purchase_order_items');
            DB::statement('ALTER TABLE purchase_order_items_new RENAME TO purchase_order_items');

            DB::statement('PRAGMA foreign_keys = ON');
        } else {
            Schema::table('purchase_order_items', function (Blueprint $table) {
                $table->foreignId('variant_id')->nullable()->after('product_id')
                      ->constrained('product_variants')->nullOnDelete();
                $table->string('variant_label')->nullable()->after('product_name');
            });
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() !== 'sqlite') {
            Schema::table('purchase_order_items', function (Blueprint $table) {
                $table->dropForeign(['variant_id']);
                $table->dropColumn(['variant_id', 'variant_label']);
            });
        }
    }
};
