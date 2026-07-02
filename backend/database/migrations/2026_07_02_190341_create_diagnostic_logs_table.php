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
        Schema::create('diagnostic_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('ip_address', 45);
            $table->string('isp', 150)->default('Unknown');
            $table->text('user_agent')->nullable();
            $table->string('platform', 50)->default('web-owner');
            $table->integer('latency_ms')->default(0);
            $table->integer('request_count')->default(1);
            $table->date('log_date');
            $table->timestamps();

            $table->unique(['tenant_id', 'ip_address', 'platform', 'log_date'], 'tenant_ip_platform_date_unique');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('diagnostic_logs');
    }
};
