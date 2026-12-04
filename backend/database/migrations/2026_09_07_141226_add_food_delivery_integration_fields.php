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
        Schema::table('tenants', function (Blueprint $table) {
            if (!Schema::hasColumn('tenants', 'is_food_delivery')) {
                $table->boolean('is_food_delivery')->default(true)->after('status');
            }
            if (!Schema::hasColumn('tenants', 'business_type')) {
                $table->string('business_type')->default('fnb')->after('is_food_delivery');
            }
            if (!Schema::hasColumn('tenants', 'delivery_commission_rate')) {
                $table->decimal('delivery_commission_rate', 5, 2)->default(10.00)->after('business_type');
            }
            if (!Schema::hasColumn('tenants', 'delivery_webhook_url')) {
                $table->string('delivery_webhook_url')->nullable()->after('delivery_commission_rate');
            }
        });

        Schema::table('transactions', function (Blueprint $table) {
            $table->string('order_type', 50)->nullable()->change();
            if (!Schema::hasColumn('transactions', 'delivery_order_number')) {
                $table->string('delivery_order_number')->nullable()->index()->after('receipt_number');
            }
            if (!Schema::hasColumn('transactions', 'delivery_customer_name')) {
                $table->string('delivery_customer_name')->nullable()->after('delivery_order_number');
            }
            if (!Schema::hasColumn('transactions', 'delivery_customer_phone')) {
                $table->string('delivery_customer_phone')->nullable()->after('delivery_customer_name');
            }
            if (!Schema::hasColumn('transactions', 'delivery_customer_address')) {
                $table->text('delivery_customer_address')->nullable()->after('delivery_customer_phone');
            }
            if (!Schema::hasColumn('transactions', 'delivery_driver_name')) {
                $table->string('delivery_driver_name')->nullable()->after('delivery_customer_address');
            }
            if (!Schema::hasColumn('transactions', 'delivery_driver_phone')) {
                $table->string('delivery_driver_phone')->nullable()->after('delivery_driver_name');
            }
            if (!Schema::hasColumn('transactions', 'delivery_fee')) {
                $table->decimal('delivery_fee', 12, 2)->default(0)->after('delivery_driver_phone');
            }
            if (!Schema::hasColumn('transactions', 'delivery_commission_amount')) {
                $table->decimal('delivery_commission_amount', 12, 2)->default(0)->after('delivery_fee');
            }
            if (!Schema::hasColumn('transactions', 'delivery_net_amount')) {
                $table->decimal('delivery_net_amount', 12, 2)->default(0)->after('delivery_commission_amount');
            }
            if (!Schema::hasColumn('transactions', 'delivery_status')) {
                $table->string('delivery_status')->default('pending')->after('delivery_net_amount');
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('tenants', function (Blueprint $table) {
            $table->dropColumn([
                'is_food_delivery',
                'business_type',
                'delivery_commission_rate',
                'delivery_webhook_url',
            ]);
        });

        Schema::table('transactions', function (Blueprint $table) {
            $table->dropColumn([
                'delivery_order_number',
                'delivery_customer_name',
                'delivery_customer_phone',
                'delivery_customer_address',
                'delivery_driver_name',
                'delivery_driver_phone',
                'delivery_fee',
                'delivery_commission_amount',
                'delivery_net_amount',
                'delivery_status',
            ]);
        });
    }
};
