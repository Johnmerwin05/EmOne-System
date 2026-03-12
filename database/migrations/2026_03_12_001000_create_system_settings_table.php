<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('system_settings', function (Blueprint $table) {
            $table->id();
            $table->string('timezone', 64)->default('UTC');
            $table->string('company_name', 255)->default('EmOne System');
            $table->string('company_address', 500)->nullable();
            $table->string('company_email', 255)->nullable();
            $table->string('company_phone', 50)->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('system_settings');
    }
};
