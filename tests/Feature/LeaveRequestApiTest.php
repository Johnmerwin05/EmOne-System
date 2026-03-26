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

    public function test_supervisor_approval_feed_is_limited_to_same_department_and_section(): void
    {
        $supervisor = $this->createUserWithEmployee('Supervisor', [
            'department' => 'IT',
            'section' => 'Development',
        ]);
        $this->createUserWithEmployee('Manager', [
            'department' => 'IT',
            'section' => 'Leadership',
        ]);
        $sameTeam = $this->createUserWithEmployee('Staff', [
            'department' => 'IT',
            'section' => 'Development',
        ]);
        $sameDepartmentDifferentSection = $this->createUserWithEmployee('Staff', [
            'department' => 'IT',
            'section' => 'Support',
        ]);
        $this->createUserWithEmployee('Supervisor', [
            'department' => 'IT',
            'section' => 'Support',
        ]);
        $otherDepartment = $this->createUserWithEmployee('Staff', [
            'department' => 'HR',
            'section' => 'Recruitment',
        ]);
        $this->createUserWithEmployee('Supervisor', [
            'department' => 'HR',
            'section' => 'Recruitment',
        ]);
        $this->createUserWithEmployee('Manager', [
            'department' => 'HR',
            'section' => 'Leadership',
        ]);
        $leaveType = $this->createLeaveType('VL', 'Vacation Leave');

        $visibleRequest = $this->createLeaveRequest($sameTeam, $leaveType, 'Same team');
        $hiddenSameDepartment = $this->createLeaveRequest($sameDepartmentDifferentSection, $leaveType, 'Different section');
        $hiddenOtherDepartment = $this->createLeaveRequest($otherDepartment, $leaveType, 'Different department');

        $response = $this
            ->actingAs($supervisor)
            ->getJson('/api/portal/approvals');

        $response
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('permissions.role_scope', 'Department and section requests');

        $requestIds = collect($response->json('data'))->pluck('id')->all();

        $this->assertContains($visibleRequest->id, $requestIds);
        $this->assertNotContains($hiddenSameDepartment->id, $requestIds);
        $this->assertNotContains($hiddenOtherDepartment->id, $requestIds);
    }

    public function test_manager_approval_feed_shows_same_department_requests(): void
    {
        $manager = $this->createUserWithEmployee('Manager', [
            'department' => 'IT',
            'section' => 'Leadership',
        ]);
        $this->createUserWithEmployee('Supervisor', [
            'department' => 'IT',
            'section' => 'Support',
        ]);
        $sameDepartment = $this->createUserWithEmployee('Staff', [
            'department' => 'IT',
            'section' => 'Support',
        ]);
        $otherDepartment = $this->createUserWithEmployee('Staff', [
            'department' => 'HR',
            'section' => 'Recruitment',
        ]);
        $this->createUserWithEmployee('Supervisor', [
            'department' => 'HR',
            'section' => 'Recruitment',
        ]);
        $this->createUserWithEmployee('Manager', [
            'department' => 'HR',
            'section' => 'Leadership',
        ]);
        $leaveType = $this->createLeaveType('VL', 'Vacation Leave');

        $visibleRequest = $this->createLeaveRequest($sameDepartment, $leaveType, 'Same department');
        $hiddenRequest = $this->createLeaveRequest($otherDepartment, $leaveType, 'Other department');

        $response = $this
            ->actingAs($manager)
            ->getJson('/api/portal/approvals');

        $response
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('permissions.role_scope', 'Department requests');

        $requestIds = collect($response->json('data'))->pluck('id')->all();

        $this->assertContains($visibleRequest->id, $requestIds);
        $this->assertNotContains($hiddenRequest->id, $requestIds);
    }

    public function test_regular_employee_only_sees_own_requests_on_approval_page(): void
    {
        $this->createUserWithEmployee('Supervisor', [
            'department' => 'IT',
            'section' => 'Development',
        ]);
        $this->createUserWithEmployee('Manager', [
            'department' => 'IT',
            'section' => 'Leadership',
        ]);
        $employee = $this->createUserWithEmployee('Staff', [
            'department' => 'IT',
            'section' => 'Development',
        ]);
        $coworker = $this->createUserWithEmployee('Staff', [
            'department' => 'IT',
            'section' => 'Development',
        ]);
        $leaveType = $this->createLeaveType('VL', 'Vacation Leave');

        $ownRequest = $this->createLeaveRequest($employee, $leaveType, 'Own request');
        $otherRequest = $this->createLeaveRequest($coworker, $leaveType, 'Other request');

        $response = $this
            ->actingAs($employee)
            ->getJson('/api/portal/approvals');

        $response
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('permissions.can_decide', false)
            ->assertJsonPath('permissions.role_scope', 'My requests');

        $requestIds = collect($response->json('data'))->pluck('id')->all();

        $this->assertContains($ownRequest->id, $requestIds);
        $this->assertNotContains($otherRequest->id, $requestIds);
    }

    public function test_regular_employee_cannot_approve_leave_requests(): void
    {
        $requester = $this->createUserWithEmployee('Staff', [
            'department' => 'IT',
            'section' => 'Development',
        ]);
        $coworker = $this->createUserWithEmployee('Staff', [
            'department' => 'IT',
            'section' => 'Development',
        ]);
        $supervisor = $this->createUserWithEmployee('Supervisor', [
            'department' => 'IT',
            'section' => 'Development',
        ]);
        $leaveType = $this->createLeaveType('VL', 'Vacation Leave');

        $leaveRequest = $this->createLeaveRequest($coworker, $leaveType, 'Needs approval');

        $this
            ->actingAs($requester)
            ->postJson("/api/leave-requests/{$leaveRequest->id}/decision", [
                'decision' => 'approve',
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('decision');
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

    protected function createLeaveRequest(User $requester, LeaveType $leaveType, string $reason)
    {
        $response = $this
            ->actingAs($requester)
            ->postJson('/api/leave-requests', [
                'leave_type_id' => $leaveType->id,
                'start_date' => '2026-04-01',
                'end_date' => '2026-04-01',
                'number_of_days' => 1,
                'reason' => $reason,
            ]);

        $response->assertCreated();

        return \App\Models\LeaveRequest::query()->findOrFail($response->json('data.id'));
    }
}
