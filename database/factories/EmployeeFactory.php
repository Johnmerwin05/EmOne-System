<?php

namespace Database\Factories;

use App\Models\Department;
use App\Models\Employee;
use App\Models\Position;
use App\Models\Section;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Employee>
 */
class EmployeeFactory extends Factory
{
    protected $model = Employee::class;

    public function definition(): array
    {
        static $employeeNumber = null;

        if ($employeeNumber === null) {
            $employeeNumber = Employee::query()->count() + 1;
        }

        $fallbackMap = [
            'Human Resources' => ['Recruitment', 'Employee Relations', 'Compensation'],
            'Engineering' => ['Platform', 'Applications', 'Infrastructure'],
            'Finance' => ['Treasury', 'Accounting', 'Payroll'],
            'Operations' => ['Logistics', 'Fulfillment', 'Support'],
            'Sales' => ['Enterprise', 'SMB', 'Channel'],
            'Marketing' => ['Brand', 'Digital', 'Content'],
            'Customer Success' => ['Onboarding', 'Retention', 'Support Desk'],
            'IT' => ['Security', 'Helpdesk', 'Systems'],
        ];

        $department = Department::query()->inRandomOrder()->first();
        $positionName = null;

        if ($department) {
            $section = Section::query()->where('department_id', $department->id)->inRandomOrder()->first();
            $position = $section ? Position::query()->where('section_id', $section->id)->inRandomOrder()->first() : null;
            $departmentName = $department->department_name;
            $sectionName = $section?->section_name;
            $positionName = $position?->position_name;
        } else {
            $departmentName = $this->faker->randomElement(array_keys($fallbackMap));
            $sectionName = $this->faker->randomElement($fallbackMap[$departmentName]);
        }

        $firstName = $this->faker->firstName();
        $lastName = $this->faker->lastName();
        $middleName = $this->faker->boolean(60) ? $this->faker->firstName() : null;
        $employeeCode = sprintf('EMP-%06d', $employeeNumber++);

        return [
            'employee_code' => $employeeCode,
            'first_name' => $firstName,
            'middle_name' => $middleName,
            'last_name' => $lastName,
            'email' => strtolower($firstName.'.'.$lastName.'.'.$employeeCode.'@emone.system'),
            'phone' => $this->faker->numerify('09#########'),
            'department' => $departmentName,
            'section' => $sectionName,
            'position' => $positionName ?? $this->faker->jobTitle(),
            'employment_status' => $this->faker->randomElement(['regular','probation', 'contractual', 'resigned', 'awol', 'terminated']),
            'hire_date' => $this->faker->dateTimeBetween('-10 years', 'now')->format('Y-m-d'),
            'salary' => $this->faker->numberBetween(22000, 180000),
            'address' => $this->faker->address(),
            'notes' => $this->faker->boolean(35) ? $this->faker->sentence() : null,
        ];
    }
}
