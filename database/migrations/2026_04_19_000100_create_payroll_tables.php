<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payroll_deduction_configs', function (Blueprint $table) {
            $table->id();
            $table->string('code', 32)->unique();
            $table->string('name');
            $table->string('category', 32)->default('mandatory');
            $table->string('calculation_type', 32);
            $table->boolean('is_active')->default(true);
            $table->unsignedInteger('sort_order')->default(0);
            $table->json('rules');
            $table->timestamps();
        });

        Schema::create('payroll_runs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('generated_dtr_report_id')
                ->constrained('generated_dtr_reports')
                ->cascadeOnDelete();
            $table->foreignId('processed_by_user_id')
                ->constrained('users')
                ->cascadeOnDelete();
            $table->string('run_number')->unique();
            $table->string('batch_name');
            $table->string('status', 32)->default('queued');
            $table->date('period_start');
            $table->date('period_end');
            $table->string('cutoff_key', 32)->nullable();
            $table->unsignedInteger('employee_count')->default(0);
            $table->decimal('gross_pay_total', 14, 2)->default(0);
            $table->decimal('deductions_total', 14, 2)->default(0);
            $table->decimal('net_pay_total', 14, 2)->default(0);
            $table->json('config_snapshot')->nullable();
            $table->json('summary')->nullable();
            $table->timestamp('processed_at')->nullable();
            $table->timestamps();

            $table->index(['status', 'created_at']);
            $table->index(['period_start', 'period_end']);
        });

        Schema::create('payroll_run_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('payroll_run_id')->constrained('payroll_runs')->cascadeOnDelete();
            $table->foreignId('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->string('employee_code', 64)->nullable();
            $table->string('employee_name');
            $table->decimal('salary', 12, 2)->default(0);
            $table->decimal('daily_rate', 12, 2)->default(0);
            $table->decimal('hourly_rate', 12, 2)->default(0);
            $table->decimal('regular_pay', 12, 2)->default(0);
            $table->decimal('overtime_pay', 12, 2)->default(0);
            $table->decimal('holiday_pay', 12, 2)->default(0);
            $table->decimal('gross_pay', 12, 2)->default(0);
            $table->decimal('deductions_total', 12, 2)->default(0);
            $table->decimal('net_pay', 12, 2)->default(0);
            $table->json('earnings_breakdown')->nullable();
            $table->json('dtr_summary')->nullable();
            $table->json('source_rows')->nullable();
            $table->timestamps();

            $table->unique(['payroll_run_id', 'employee_id']);
            $table->index(['employee_id', 'created_at']);
        });

        Schema::create('payroll_run_item_deductions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('payroll_run_item_id')
                ->constrained('payroll_run_items')
                ->cascadeOnDelete();
            $table->foreignId('payroll_deduction_config_id')
                ->nullable()
                ->constrained('payroll_deduction_configs')
                ->nullOnDelete();
            $table->string('code', 32);
            $table->string('name');
            $table->string('category', 32)->default('mandatory');
            $table->decimal('employee_share', 12, 2)->default(0);
            $table->decimal('employer_share', 12, 2)->default(0);
            $table->json('computation_meta')->nullable();
            $table->timestamps();

            $table->index(['code', 'created_at']);
        });

        Schema::create('payslips', function (Blueprint $table) {
            $table->id();
            $table->foreignId('payroll_run_id')->constrained('payroll_runs')->cascadeOnDelete();
            $table->foreignId('payroll_run_item_id')->constrained('payroll_run_items')->cascadeOnDelete();
            $table->foreignId('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->string('payslip_number')->unique();
            $table->timestamp('issued_at')->nullable();
            $table->json('payload');
            $table->timestamps();

            $table->index(['employee_id', 'created_at']);
            $table->index(['payroll_run_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payslips');
        Schema::dropIfExists('payroll_run_item_deductions');
        Schema::dropIfExists('payroll_run_items');
        Schema::dropIfExists('payroll_runs');
        Schema::dropIfExists('payroll_deduction_configs');
    }
};
