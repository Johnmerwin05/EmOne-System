<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('work_calendars', function (Blueprint $table) {
            $table->id();
            $table->unsignedSmallInteger('year')->unique();
            $table->string('name', 120);
            $table->timestamps();
        });

        Schema::create('work_calendar_days', function (Blueprint $table) {
            $table->id();
            $table->foreignId('work_calendar_id')->constrained()->cascadeOnDelete();
            $table->date('date');
            $table->boolean('is_working_day')->default(false);
            $table->timestamps();

            $table->unique(['work_calendar_id', 'date']);
            $table->index('date');
        });

        Schema::create('holidays', function (Blueprint $table) {
            $table->id();
            $table->foreignId('work_calendar_id')->constrained()->cascadeOnDelete();
            $table->date('date');
            $table->string('name', 160);
            $table->text('description')->nullable();
            $table->timestamps();

            $table->unique(['work_calendar_id', 'date']);
            $table->index('date');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('holidays');
        Schema::dropIfExists('work_calendar_days');
        Schema::dropIfExists('work_calendars');
    }
};
