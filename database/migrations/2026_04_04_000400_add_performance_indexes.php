<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('employees', function (Blueprint $table) {
            $table->index(['department', 'section', 'last_name', 'first_name'], 'employees_directory_lookup_index');
        });

        Schema::table('leave_requests', function (Blueprint $table) {
            $table->index(['employee_id', 'submitted_at', 'id'], 'leave_requests_employee_submitted_index');
            $table->index(['current_approver_user_id', 'status', 'submitted_at'], 'leave_requests_approver_queue_index');
            $table->index(['leave_type_id', 'status', 'approved_at'], 'leave_requests_balance_lookup_index');
        });

        Schema::table('leave_request_approvals', function (Blueprint $table) {
            $table->index(['leave_request_id', 'status'], 'leave_request_approvals_status_index');
        });

        Schema::table('attendance_logs', function (Blueprint $table) {
            $table->index(['user_id', 'clock_in_at'], 'attendance_logs_user_clock_in_index');
        });
    }

    public function down(): void
    {
        Schema::table('attendance_logs', function (Blueprint $table) {
            $table->dropIndex('attendance_logs_user_clock_in_index');
        });

        Schema::table('leave_request_approvals', function (Blueprint $table) {
            $table->dropIndex('leave_request_approvals_status_index');
        });

        Schema::table('leave_requests', function (Blueprint $table) {
            $table->dropIndex('leave_requests_employee_submitted_index');
            $table->dropIndex('leave_requests_approver_queue_index');
            $table->dropIndex('leave_requests_balance_lookup_index');
        });

        Schema::table('employees', function (Blueprint $table) {
            $table->dropIndex('employees_directory_lookup_index');
        });
    }
};
