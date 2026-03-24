<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('employees', function (Blueprint $table) {
            $table->id();
            $table->string('employee_code', 50)->unique();
            $table->string('first_name', 100);
            $table->string('middle_name', 100)->nullable();
            $table->string('last_name', 100);
            $table->string('email')->unique();
            $table->string('phone', 30)->nullable();
            $table->string('department', 150);
            $table->string('section', 150)->nullable();
            $table->string('position', 150);
            $table->string('employment_status', 30)->default('regular');
            $table->date('hire_date');
            $table->decimal('salary', 12, 2)->nullable();
            $table->text('address')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index(['employment_status', 'department']);
            $table->index(['department', 'section']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('employees');
    }
};
