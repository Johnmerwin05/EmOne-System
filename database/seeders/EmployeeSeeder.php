<?php

namespace Database\Seeders;

use App\Models\Employee;
use Illuminate\Database\Seeder;

class EmployeeSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([
            DepartmentSectionSeeder::class,
            PositionSeeder::class,
        ]);

        Employee::factory()->count(500)->create();
    }
}
