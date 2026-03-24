<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('employees', function (Blueprint $table) {
            if (Schema::hasColumn('employees', 'sick_leave_balance')) {
                $table->dropColumn('sick_leave_balance');
            }

            if (Schema::hasColumn('employees', 'vacation_leave_balance')) {
                $table->dropColumn('vacation_leave_balance');
            }

            if (Schema::hasColumn('employees', 'vacation_leave_accrued_until')) {
                $table->dropColumn('vacation_leave_accrued_until');
            }
        });
    }

    public function down(): void
    {
        Schema::table('employees', function (Blueprint $table) {
            if (! Schema::hasColumn('employees', 'sick_leave_balance')) {
                $table->decimal('sick_leave_balance', 8, 2)->default(0)->after('salary');
            }

            if (! Schema::hasColumn('employees', 'vacation_leave_balance')) {
                $table->decimal('vacation_leave_balance', 8, 2)->default(0)->after('salary');
            }

            if (! Schema::hasColumn('employees', 'vacation_leave_accrued_until')) {
                $table->date('vacation_leave_accrued_until')->nullable()->after('salary');
            }
        });
    }
};
