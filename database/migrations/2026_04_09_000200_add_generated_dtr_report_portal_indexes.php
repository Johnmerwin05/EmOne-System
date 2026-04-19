<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('generated_dtr_reports', function (Blueprint $table) {
            $table->index(['generated_at', 'id'], 'generated_dtr_reports_generated_at_id_index');
        });

        Schema::table('generated_dtr_report_recipients', function (Blueprint $table) {
            $table->index(
                ['employee_id', 'generated_dtr_report_id'],
                'generated_dtr_report_recipients_employee_report_index'
            );
        });
    }

    public function down(): void
    {
        Schema::table('generated_dtr_report_recipients', function (Blueprint $table) {
            $table->dropIndex('generated_dtr_report_recipients_employee_report_index');
        });

        Schema::table('generated_dtr_reports', function (Blueprint $table) {
            $table->dropIndex('generated_dtr_reports_generated_at_id_index');
        });
    }
};
