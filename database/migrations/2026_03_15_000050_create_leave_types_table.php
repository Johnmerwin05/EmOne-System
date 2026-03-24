<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('leave_types', function (Blueprint $table) {
            $table->id();
            $table->string('leave_type_code', 50)->unique();
            $table->string('leave_type_name', 120)->unique();
            $table->text('description')->nullable();
            $table->decimal('default_allocation', 6, 2)->nullable();
            $table->string('allocation_type', 20)->default('monthly');
            $table->decimal('accrual_rate', 8, 2)->nullable();
            $table->decimal('yearly_cap', 8, 2)->nullable();
            $table->string('accrual_start_policy', 30)->default('immediate');
            $table->string('reset_cycle', 20)->default('none');
            $table->string('carry_over_policy', 30)->nullable()->default('none');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('leave_types');
    }
};
