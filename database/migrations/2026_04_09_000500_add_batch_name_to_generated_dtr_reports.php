<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('generated_dtr_reports', function (Blueprint $table) {
            if (! Schema::hasColumn('generated_dtr_reports', 'batch_name')) {
                $table->string('batch_name')->nullable()->after('section');
                $table->index(['batch_name', 'generated_at'], 'generated_dtr_reports_batch_generated_index');
            }
        });
    }

    public function down(): void
    {
        Schema::table('generated_dtr_reports', function (Blueprint $table) {
            if (Schema::hasColumn('generated_dtr_reports', 'batch_name')) {
                $table->dropIndex('generated_dtr_reports_batch_generated_index');
                $table->dropColumn('batch_name');
            }
        });
    }
};
