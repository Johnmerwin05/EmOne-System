<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('attendance_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('employee_id')->nullable()->constrained()->nullOnDelete();
            $table->string('timezone', 64);
            $table->date('attendance_date');
            $table->dateTime('clock_in_at_utc')->nullable();
            $table->dateTime('clock_out_at_utc')->nullable();
            $table->unsignedInteger('worked_minutes')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'attendance_date']);
            $table->index(['user_id', 'clock_out_at_utc']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('attendance_logs');
    }
};
