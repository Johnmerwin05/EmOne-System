<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('positions', function (Blueprint $table) {
            $table->id();
            $table->string('position_code', 50)->unique();
            $table->string('position_name', 150);
            $table->foreignId('department_id')->constrained()->cascadeOnDelete();
            $table->foreignId('section_id')->constrained()->cascadeOnDelete();
            $table->timestamps();

            $table->unique(['department_id', 'section_id', 'position_name']);
            $table->index(['department_id', 'section_id']);
        });

        $positionRows = DB::table('employees')
            ->select('department', 'section', 'position')
            ->whereNotNull('department')
            ->where('department', '!=', '')
            ->whereNotNull('section')
            ->where('section', '!=', '')
            ->whereNotNull('position')
            ->where('position', '!=', '')
            ->distinct()
            ->orderBy('department')
            ->orderBy('section')
            ->orderBy('position')
            ->get();

        $sectionMap = DB::table('sections')
            ->join('departments', 'departments.id', '=', 'sections.department_id')
            ->select('sections.id as section_id', 'sections.section_name', 'departments.id as department_id', 'departments.department_name')
            ->get()
            ->keyBy(fn ($row) => $row->department_name.'|'.$row->section_name);

        $positionCounter = 1;
        $now = now();

        foreach ($positionRows as $row) {
            $section = $sectionMap->get($row->department.'|'.$row->section);

            if (! $section) {
                continue;
            }

            DB::table('positions')->updateOrInsert(
                [
                    'department_id' => $section->department_id,
                    'section_id' => $section->section_id,
                    'position_name' => $row->position,
                ],
                [
                    'position_code' => sprintf('POS-%04d', $positionCounter++),
                    'created_at' => $now,
                    'updated_at' => $now,
                ]
            );
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('positions');
    }
};
