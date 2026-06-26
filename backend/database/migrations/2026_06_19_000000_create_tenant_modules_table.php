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
        Schema::create('tenant_modules', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('tenant_id');
            $table->string('module_key'); // e.g., 'inwhatsapp'
            $table->string('status')->default('inactive'); // active, inactive, pending
            $table->timestamp('expires_at')->nullable(); // null means lifetime or untracked
            
            // Payment columns
            $table->string('billing_cycle')->nullable(); // monthly, yearly
            $table->decimal('amount', 15, 2)->default(0);
            $table->decimal('final_amount', 15, 2)->default(0);
            $table->string('payment_status')->default('unpaid'); // paid, unpaid
            $table->string('payment_ref')->nullable(); // unique merchantOrderId for Duitku
            $table->string('payment_channel')->nullable(); // payment method code
            $table->text('payment_data')->nullable(); // JSON response from Duitku
            $table->timestamp('paid_at')->nullable();
            
            $table->timestamps();

            $table->foreign('tenant_id')
                ->references('id')
                ->on('tenants')
                ->onDelete('cascade');

            $table->unique(['tenant_id', 'module_key']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('tenant_modules');
    }
};
