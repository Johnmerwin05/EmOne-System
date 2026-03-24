<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('leave_types', function (Blueprint $table) {
            if (! Schema::hasColumn('leave_types', 'allocation_type')) {
                $table->string('allocation_type', 20)->default('monthly')->after('default_allocation');
            }

            if (! Schema::hasColumn('leave_types', 'accrual_rate')) {
                $table->decimal('accrual_rate', 8, 2)->nullable()->after('allocation_type');
            }

            if (! Schema::hasColumn('leave_types', 'yearly_cap')) {
                $table->decimal('yearly_cap', 8, 2)->nullable()->after('accrual_rate');
            }

            if (! Schema::hasColumn('leave_types', 'accrual_start_policy')) {
                $table->string('accrual_start_policy', 30)->default('immediate')->after('yearly_cap');
            }

            if (! Schema::hasColumn('leave_types', 'reset_cycle')) {
                $table->string('reset_cycle', 20)->default('none')->after('accrual_start_policy');
            }

            if (! Schema::hasColumn('leave_types', 'carry_over_policy')) {
                $table->string('carry_over_policy', 30)->nullable()->default('none')->after('reset_cycle');
            }
        });
    }

    public function down(): void
    {
        Schema::table('leave_types', function (Blueprint $table) {
            foreach (['carry_over_policy', 'reset_cycle', 'accrual_start_policy', 'yearly_cap', 'accrual_rate', 'allocation_type'] as $column) {
                if (Schema::hasColumn('leave_types', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
