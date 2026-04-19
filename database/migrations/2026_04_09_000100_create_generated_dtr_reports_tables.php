<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('generated_dtr_reports', function (Blueprint $table) {
            $table->id();
            $table->foreignId('generated_by_user_id')->constrained('users')->cascadeOnDelete();
            $table->string('scope_type', 32);
            $table->string('division')->nullable();
            $table->string('section')->nullable();
            $table->date('start_date');
            $table->date('end_date');
            $table->unsignedInteger('employee_count')->default(0);
            $table->json('filter_snapshot')->nullable();
            $table->json('report_data');
            $table->timestamp('generated_at');
            $table->timestamps();

            $table->index(['generated_by_user_id', 'generated_at']);
            $table->index(['scope_type', 'generated_at']);
            $table->index(['start_date', 'end_date']);
        });

        Schema::create('generated_dtr_report_recipients', function (Blueprint $table) {
            $table->id();
            $table->foreignId('generated_dtr_report_id')
                ->constrained('generated_dtr_reports')
                ->cascadeOnDelete();
            $table->foreignId('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['generated_dtr_report_id', 'employee_id'], 'generated_dtr_report_employee_unique');
            $table->index(['employee_id', 'created_at']);
            $table->index(['user_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('generated_dtr_report_recipients');
        Schema::dropIfExists('generated_dtr_reports');
    }
};
