<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('overtime_requests', function (Blueprint $table) {
            if (! Schema::hasColumn('overtime_requests', 'start_time')) {
                $table->time('start_time')->nullable()->after('overtime_date');
            }

            if (! Schema::hasColumn('overtime_requests', 'end_time')) {
                $table->time('end_time')->nullable()->after('start_time');
            }
        });

        DB::table('overtime_requests')
            ->whereNull('start_time')
            ->update(['start_time' => '00:00:00']);

        DB::table('overtime_requests')
            ->whereNull('end_time')
            ->update(['end_time' => '00:30:00']);
    }

    public function down(): void
    {
        Schema::table('overtime_requests', function (Blueprint $table) {
            if (Schema::hasColumn('overtime_requests', 'end_time')) {
                $table->dropColumn('end_time');
            }

            if (Schema::hasColumn('overtime_requests', 'start_time')) {
                $table->dropColumn('start_time');
            }
        });
    }
};
