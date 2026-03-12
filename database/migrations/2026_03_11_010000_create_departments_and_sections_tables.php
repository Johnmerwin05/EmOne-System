<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('departments', function (Blueprint $table) {
            $table->id();
            $table->string('department_code', 50)->unique();
            $table->string('department_name', 150)->unique();
            $table->timestamps();
        });

        Schema::create('sections', function (Blueprint $table) {
            $table->id();
            $table->foreignId('department_id')->constrained()->cascadeOnDelete();
            $table->string('section_code', 50)->unique();
            $table->string('section_name', 150)->unique();
            $table->timestamps();

            $table->index(['department_id', 'section_name']);
        });

        $now = now();
        $departmentNames = DB::table('employees')
            ->whereNotNull('department')
            ->where('department', '!=', '')
            ->distinct()
            ->orderBy('department')
            ->pluck('department');

        $departmentIds = [];
        $departmentCounter = 1;

        foreach ($departmentNames as $departmentName) {
            $id = DB::table('departments')->insertGetId([
                'department_code' => sprintf('DEPT-%04d', $departmentCounter++),
                'department_name' => $departmentName,
                'created_at' => $now,
                'updated_at' => $now,
            ]);

            $departmentIds[$departmentName] = $id;
        }

        $sectionRows = DB::table('employees')
            ->select('department', 'section')
            ->whereNotNull('department')
            ->where('department', '!=', '')
            ->whereNotNull('section')
            ->where('section', '!=', '')
            ->distinct()
            ->orderBy('department')
            ->orderBy('section')
            ->get();

        $sectionCounter = 1;

        foreach ($sectionRows as $row) {
            $departmentId = $departmentIds[$row->department] ?? null;

            if ($departmentId === null) {
                continue;
            }

            DB::table('sections')->insert([
                'department_id' => $departmentId,
                'section_code' => sprintf('SEC-%04d', $sectionCounter++),
                'section_name' => $row->section,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('sections');
        Schema::dropIfExists('departments');
    }
};
