<?php

namespace Tests\Feature;

use App\Models\Employee;
use App\Models\Department;
use App\Models\Position;
use App\Models\Section;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class EmployeeApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_authenticated_users_can_list_employees(): void
    {
        $user = User::factory()->create();

        Employee::query()->create([
            'employee_code' => 'EMP-0001',
            'first_name' => 'Jane',
            'middle_name' => 'D',
            'last_name' => 'Doe',
            'email' => 'jane@example.com',
            'phone' => '123456789',
            'department' => 'HR',
            'section' => 'Recruitment',
            'position' => 'Manager',
            'employment_status' => 'active',
            'hire_date' => '2025-01-15',
            'salary' => 55000,
            'address' => 'Sample Address',
            'notes' => 'Sample Note',
        ]);

        $response = $this
            ->actingAs($user)
            ->getJson('/api/employees');

        $response
            ->assertOk()
            ->assertJsonStructure([
                'message',
                'data' => [
                    ['id', 'employee_code', 'full_name', 'department', 'section', 'position'],
                ],
                'meta' => ['current_page', 'last_page', 'per_page', 'total'],
                'filters' => ['search', 'department', 'section'],
                'options' => ['departments', 'sections'],
            ]);
    }

    public function test_authenticated_users_can_create_and_update_an_employee(): void
    {
        $user = User::factory()->create();
        $engineering = Department::query()->create([
            'department_code' => 'DEPT-0001',
            'department_name' => 'Engineering',
        ]);
        $platform = Section::query()->create([
            'department_id' => $engineering->id,
            'section_code' => 'SEC-0001',
            'section_name' => 'Platform',
        ]);
        Position::query()->create([
            'department_id' => $engineering->id,
            'section_id' => $platform->id,
            'position_code' => 'POS-0001',
            'position_name' => 'Developer',
        ]);

        $product = Department::query()->create([
            'department_code' => 'DEPT-0002',
            'department_name' => 'Product',
        ]);
        $applications = Section::query()->create([
            'department_id' => $product->id,
            'section_code' => 'SEC-0002',
            'section_name' => 'Applications',
        ]);
        Position::query()->create([
            'department_id' => $product->id,
            'section_id' => $applications->id,
            'position_code' => 'POS-0002',
            'position_name' => 'Senior Developer',
        ]);

        $createResponse = $this
            ->actingAs($user)
            ->postJson('/api/employees', [
                'employee_code' => 'EMP-0002',
                'first_name' => 'John',
                'middle_name' => 'M',
                'last_name' => 'Smith',
                'email' => 'john@example.com',
                'phone' => '5551231234',
                'department' => 'Engineering',
                'section' => 'Platform',
                'position' => 'Developer',
                'employment_status' => 'regular',
                'hire_date' => '2025-02-01',
                'salary' => 72000,
                'address' => '123 Main St',
                'notes' => 'New employee',
            ]);

        $createResponse
            ->assertCreated()
            ->assertJsonPath('data.employee_code', 'EMP-0002');

        $employee = Employee::firstOrFail();

        $updateResponse = $this
            ->actingAs($user)
            ->putJson("/api/employees/{$employee->id}", [
                'employee_code' => 'EMP-0002',
                'first_name' => 'John',
                'middle_name' => 'M',
                'last_name' => 'Smith',
                'email' => 'john@example.com',
                'phone' => '5551231234',
                'department' => 'Product',
                'section' => 'Applications',
                'position' => 'Senior Developer',
                'employment_status' => 'probation',
                'hire_date' => '2025-02-01',
                'salary' => 76000,
                'address' => '123 Main St',
                'notes' => 'Promoted role',
            ]);

        $updateResponse
            ->assertOk()
            ->assertJsonPath('data.department', 'Product')
            ->assertJsonPath('data.section', 'Applications')
            ->assertJsonPath('data.position', 'Senior Developer')
            ->assertJsonPath('data.employment_status', 'probation');
    }

    public function test_authenticated_users_can_delete_an_employee(): void
    {
        $user = User::factory()->create();

        $employee = Employee::query()->create([
            'employee_code' => 'EMP-0003',
            'first_name' => 'Sara',
            'middle_name' => null,
            'last_name' => 'Lee',
            'email' => 'sara@example.com',
            'phone' => null,
            'department' => 'Finance',
            'section' => 'Treasury',
            'position' => 'Analyst',
            'employment_status' => 'active',
            'hire_date' => '2025-03-01',
            'salary' => 63000,
            'address' => null,
            'notes' => null,
        ]);

        $response = $this
            ->actingAs($user)
            ->deleteJson("/api/employees/{$employee->id}");

        $response
            ->assertOk()
            ->assertJsonPath('message', 'Employee deleted successfully.');

        $this->assertDatabaseMissing('employees', [
            'id' => $employee->id,
        ]);
    }
}
