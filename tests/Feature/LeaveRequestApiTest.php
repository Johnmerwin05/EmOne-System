<?php

namespace Tests\Feature;

use App\Models\Employee;
use App\Models\EmployeeLeaveBalance;
use App\Models\LeaveType;
use App\Models\User;
use App\Support\LeaveBalanceService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class LeaveRequestApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_leave_request_flows_from_supervisor_to_manager_and_deducts_balance(): void
    {
        $requester = $this->createUserWithEmployee('Staff', [
            'employee_code' => 'EMP-1001',
            'department' => 'IT',
            'section' => 'Development',
            'hire_date' => '2026-01-01',
        ]);
        $supervisor = $this->createUserWithEmployee('Supervisor', [
            'employee_code' => 'EMP-1002',
            'department' => 'IT',
            'section' => 'Development',
        ]);
        $manager = $this->createUserWithEmployee('Manager', [
            'employee_code' => 'EMP-1003',
            'department' => 'IT',
            'section' => 'Leadership',
        ]);
        $leaveType = $this->createLeaveType('VL', 'Vacation Leave');
        $balanceService = app(LeaveBalanceService::class);

        $initialBalance = $balanceService->balanceRecord($requester->employee, $leaveType);

        $this->assertSame(3.75, (float) $initialBalance->balance);
        $this->assertSame(0.0, (float) $initialBalance->used_balance);

        $createResponse = $this
            ->actingAs($requester)
            ->postJson('/api/leave-requests', [
                'leave_type_id' => $leaveType->id,
                'start_date' => '2026-03-20',
                'end_date' => '2026-03-20',
                'number_of_days' => 1,
                'reason' => 'Family travel',
            ]);

        $leaveRequestId = $createResponse->json('data.id');

        $createResponse
            ->assertCreated()
            ->assertJsonPath('data.status', 'Pending')
            ->assertJsonPath('data.current_approval_level', 'Supervisor')
            ->assertJsonPath('data.approver_information.current_approver.id', $supervisor->id);

        $this
            ->actingAs($supervisor)
            ->postJson("/api/leave-requests/{$leaveRequestId}/decision", [
                'decision' => 'approve',
                'remarks' => 'Approved at supervisor level.',
            ])
            ->assertOk()
            ->assertJsonPath('data.status', 'Pending')
            ->assertJsonPath('data.current_approval_level', 'Manager')
            ->assertJsonPath('data.approver_information.current_approver.id', $manager->id);

        $this
            ->actingAs($manager)
            ->postJson("/api/leave-requests/{$leaveRequestId}/decision", [
                'decision' => 'approve',
                'remarks' => 'Approved at manager level.',
            ])
            ->assertOk()
            ->assertJsonPath('data.status', 'Approved');

        $this->assertDatabaseHas('leave_requests', [
            'id' => $leaveRequestId,
            'status' => 'Approved',
            'final_approver_user_id' => $manager->id,
        ]);

        $updatedBalance = EmployeeLeaveBalance::query()
            ->where('employee_id', $requester->employee_id)
            ->where('leave_type_id', $leaveType->id)
            ->firstOrFail();

        $this->assertSame(2.50, (float) $updatedBalance->balance);
        $this->assertSame(1.25, (float) $updatedBalance->used_balance);
    }

    public function test_request_without_matching_supervisor_goes_directly_to_manager(): void
    {
        $requester = $this->createUserWithEmployee('Staff', [
            'employee_code' => 'EMP-2001',
            'department' => 'IT',
            'section' => 'Support',
        ]);
        $manager = $this->createUserWithEmployee('Manager', [
            'employee_code' => 'EMP-2002',
            'department' => 'IT',
            'section' => 'Leadership',
        ]);
        $leaveType = $this->createLeaveType('VL', 'Vacation Leave');

        $response = $this
            ->actingAs($requester)
            ->postJson('/api/leave-requests', [
                'leave_type_id' => $leaveType->id,
                'start_date' => '2026-04-01',
                'end_date' => '2026-04-01',
                'number_of_days' => 1,
                'reason' => 'Medical appointment',
            ]);

        $response
            ->assertCreated()
            ->assertJsonPath('data.current_approval_level', 'Manager')
            ->assertJsonPath('data.approver_information.current_approver.id', $manager->id);
    }

    protected function createUserWithEmployee(string $roleName, array $employeeAttributes = []): User
    {
        $role = Role::firstOrCreate([
            'name' => $roleName,
            'guard_name' => 'web',
        ]);

        $employee = Employee::query()->create(array_merge([
            'employee_code' => fake()->unique()->numerify('EMP-####'),
            'first_name' => fake()->firstName(),
            'middle_name' => null,
            'last_name' => fake()->lastName(),
            'email' => fake()->unique()->safeEmail(),
            'phone' => '09123456789',
            'department' => 'IT',
            'section' => 'Development',
            'position' => $roleName,
            'employment_status' => 'active',
            'standard_timezone' => 'UTC',
            'hire_date' => '2025-01-01',
            'salary' => 25000,
        ], $employeeAttributes));

        $user = User::factory()->create([
            'name' => $employee->full_name,
            'email' => $employee->email,
            'employee_id' => $employee->id,
        ]);

        $user->syncRoles([$role->name]);

        return $user->fresh(['employee', 'roles']);
    }

    protected function createLeaveType(string $code, string $name): LeaveType
    {
        return LeaveType::query()->create([
            'leave_type_code' => $code,
            'leave_type_name' => $name,
            'description' => $name.' description',
            'default_allocation' => 15,
            'allocation_type' => 'monthly',
            'accrual_rate' => 1.25,
            'yearly_cap' => 15,
            'accrual_start_policy' => 'immediate',
            'reset_cycle' => 'yearly',
            'carry_over_policy' => 'none',
        ]);
    }
}
