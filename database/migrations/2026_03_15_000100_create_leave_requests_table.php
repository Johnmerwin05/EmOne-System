<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('leave_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('employee_id')->constrained()->cascadeOnDelete();
            $table->string('leave_type', 50);
            $table->date('start_date');
            $table->date('end_date');
            $table->decimal('number_of_days', 6, 2);
            $table->text('reason');
            $table->string('status', 20)->default('Pending');
            $table->foreignId('current_approver_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('current_approval_level', 20)->nullable();
            $table->foreignId('final_approver_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->text('final_approver_notes')->nullable();
            $table->timestamp('submitted_at')->nullable();
            $table->timestamp('approved_at')->nullable();
            $table->timestamp('rejected_at')->nullable();
            $table->timestamps();

            $table->index(['employee_id', 'status']);
            $table->index(['status', 'current_approver_user_id']);
            $table->index(['leave_type', 'start_date']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('leave_requests');
    }
};
