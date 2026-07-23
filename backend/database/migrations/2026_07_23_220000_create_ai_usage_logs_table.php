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
        Schema::create('ai_usage_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->nullable()->constrained('tenants')->onDelete('cascade');
            $table->foreignId('user_id')->nullable()->constrained('users')->onDelete('cascade');
            $table->string('feature_key'); // ai_scan, ai_analyst, cashier_voice, ai_poster, ai_marketing
            $table->string('feature_name'); // Nama Manusiawi AI
            $table->text('action_summary')->nullable(); // Deskripsi aksi/prompt
            $table->string('status')->default('success'); // success / failed
            $table->string('ip_address')->nullable();
            $table->timestamps();

            $table->index(['tenant_id', 'feature_key']);
            $table->index('created_at');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('ai_usage_logs');
    }
};
