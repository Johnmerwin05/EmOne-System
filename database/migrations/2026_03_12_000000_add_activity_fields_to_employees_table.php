<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('employees', function (Blueprint $table) {
            $table->string('standard_timezone', 64)->default('UTC')->after('employment_status');
            $table->decimal('sick_leave_balance', 8, 2)->default(0)->after('salary');
            $table->decimal('vacation_leave_balance', 8, 2)->default(0)->after('sick_leave_balance');
        });
    }

    public function down(): void
    {
        Schema::table('employees', function (Blueprint $table) {
            $table->dropColumn(['standard_timezone', 'sick_leave_balance', 'vacation_leave_balance']);
        });
    }
};
