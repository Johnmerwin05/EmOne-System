<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('attendance_photo_captures', function (Blueprint $table) {
            $table->id();
            $table->foreignId('attendance_log_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('employee_id')->nullable()->constrained()->nullOnDelete();
            $table->string('action_type', 16);
            $table->string('timezone', 64);
            $table->dateTime('captured_at');
            $table->string('photo_path');
            $table->timestamps();

            $table->unique(['attendance_log_id', 'action_type'], 'attendance_photo_unique_action');
            $table->index(['user_id', 'captured_at'], 'attendance_photo_user_captured_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('attendance_photo_captures');
    }
};
