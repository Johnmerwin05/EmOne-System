<?php

namespace Database\Seeders;

use App\Models\Department;
use App\Models\Position;
use App\Models\Section;
use Illuminate\Database\Seeder;

class PositionSeeder extends Seeder
{
    public function run(): void
    {
        $definitions = [
            'Human Resources' => [
                'Recruitment' => ['Recruitment Specialist', 'Talent Acquisition Lead'],
                'Employee Relations' => ['HR Generalist', 'Employee Relations Officer'],
                'Compensation' => ['Compensation Analyst', 'Benefits Coordinator'],
            ],
            'Engineering' => [
                'Platform' => ['Backend Engineer', 'Platform Engineer'],
                'Applications' => ['Software Developer', 'Frontend Engineer'],
                'Infrastructure' => ['DevOps Engineer', 'Site Reliability Engineer'],
            ],
            'Finance' => [
                'Treasury' => ['Treasury Analyst', 'Cash Management Officer'],
                'Accounting' => ['Accounting Associate', 'General Ledger Analyst'],
                'Payroll' => ['Payroll Specialist', 'Compensation Accountant'],
            ],
            'Operations' => [
                'Logistics' => ['Logistics Coordinator', 'Fleet Planner'],
                'Fulfillment' => ['Fulfillment Supervisor', 'Warehouse Lead'],
                'Support' => ['Operations Support Associate', 'Process Improvement Analyst'],
            ],
            'Sales' => [
                'Enterprise' => ['Enterprise Account Executive', 'Solutions Consultant'],
                'SMB' => ['SMB Sales Specialist', 'Account Manager'],
                'Channel' => ['Channel Manager', 'Partner Success Executive'],
            ],
            'Marketing' => [
                'Brand' => ['Brand Strategist', 'Creative Coordinator'],
                'Digital' => ['Digital Marketing Specialist', 'Growth Associate'],
                'Content' => ['Content Writer', 'Campaign Manager'],
            ],
            'Customer Success' => [
                'Onboarding' => ['Onboarding Specialist', 'Implementation Consultant'],
                'Retention' => ['Customer Success Manager', 'Renewals Specialist'],
                'Support Desk' => ['Support Specialist', 'Escalation Analyst'],
            ],
            'IT' => [
                'Security' => ['Security Analyst', 'Compliance Officer'],
                'Helpdesk' => ['Helpdesk Technician', 'IT Support Engineer'],
                'Systems' => ['Systems Administrator', 'Network Engineer'],
            ],
        ];

        $counter = 1;

        foreach ($definitions as $departmentName => $sections) {
            $department = Department::query()->where('department_name', $departmentName)->first();

            if (! $department) {
                continue;
            }

            foreach ($sections as $sectionName => $positions) {
                $section = Section::query()
                    ->where('department_id', $department->id)
                    ->where('section_name', $sectionName)
                    ->first();

                if (! $section) {
                    continue;
                }

                foreach ($positions as $positionName) {
                    Position::query()->updateOrCreate(
                        [
                            'department_id' => $department->id,
                            'section_id' => $section->id,
                            'position_name' => $positionName,
                        ],
                        [
                            'position_code' => sprintf('POS-%04d', $counter++),
                        ],
                    );
                }
            }
        }
    }
}
