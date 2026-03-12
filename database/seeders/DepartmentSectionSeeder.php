<?php

namespace Database\Seeders;

use App\Models\Department;
use App\Models\Section;
use Illuminate\Database\Seeder;

class DepartmentSectionSeeder extends Seeder
{
    public function run(): void
    {
        $departmentSections = [
            'Human Resources' => ['Recruitment', 'Employee Relations', 'Compensation'],
            'Engineering' => ['Platform', 'Applications', 'Infrastructure'],
            'Finance' => ['Treasury', 'Accounting', 'Payroll'],
            'Operations' => ['Logistics', 'Fulfillment', 'Support'],
            'Sales' => ['Enterprise', 'SMB', 'Channel'],
            'Marketing' => ['Brand', 'Digital', 'Content'],
            'Customer Success' => ['Onboarding', 'Retention', 'Support Desk'],
            'IT' => ['Security', 'Helpdesk', 'Systems'],
        ];

        $departmentCounter = 1;
        $sectionCounter = 1;

        foreach ($departmentSections as $departmentName => $sections) {
            $department = Department::query()->updateOrCreate(
                ['department_name' => $departmentName],
                ['department_code' => sprintf('DEPT-%04d', $departmentCounter++)],
            );

            foreach ($sections as $sectionName) {
                Section::query()->updateOrCreate(
                    ['section_name' => $sectionName],
                    [
                        'department_id' => $department->id,
                        'section_code' => sprintf('SEC-%04d', $sectionCounter++),
                    ],
                );
            }
        }
    }
}
