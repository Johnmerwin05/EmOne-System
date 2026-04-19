<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('overtime_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('employee_id')->constrained()->cascadeOnDelete();
            $table->date('overtime_date');
            $table->time('start_time');
            $table->time('end_time');
            $table->string('filing_type', 20);
            $table->decimal('requested_hours', 6, 2);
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
            $table->index(['overtime_date', 'filing_type']);
        });

        Schema::create('overtime_request_approvals', function (Blueprint $table) {
            $table->id();
            $table->foreignId('overtime_request_id')->constrained()->cascadeOnDelete();
            $table->foreignId('approver_user_id')->constrained('users')->cascadeOnDelete();
            $table->string('approval_level', 20);
            $table->string('status', 20)->default('Queued');
            $table->text('remarks')->nullable();
            $table->timestamp('acted_at')->nullable();
            $table->timestamps();

            $table->unique(
                ['overtime_request_id', 'approval_level'],
                'ot_request_approval_level_unique'
            );
            $table->index(['approver_user_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('overtime_request_approvals');
        Schema::dropIfExists('overtime_requests');
    }
};
