<?php

namespace App\Support;

use App\Models\Employee;
use App\Models\LeaveRequest;
use App\Models\User;
use Illuminate\Validation\ValidationException;

class LeaveRequestWorkflow
{
    public function resolveApprovers(Employee $employee): array
    {
        $employee->loadMissing('user.roles');

        if ($employee->user?->isManager()) {
            $systemAdmin = User::query()
                ->with('employee')
                ->whereHas('roles', fn ($query) => $query->where('name', 'System Admin')->where('guard_name', 'web'))
                ->orderBy('name')
                ->first();

            if (! $systemAdmin) {
                $systemAdmin = User::query()
                    ->with('employee')
                    ->whereHas('roles', fn ($query) => $query->where('name', 'Admin')->where('guard_name', 'web'))
                    ->orderBy('name')
                    ->first();
            }

            if (! $systemAdmin) {
                throw ValidationException::withMessages([
                    'employee_id' => ['No System Admin approver is configured for manager leave requests.'],
                ]);
            }

            return [[
                'level' => 'System Admin',
                'user' => $systemAdmin,
            ]];
        }

        $supervisor = User::query()
            ->with('employee')
            ->whereHas('roles', fn ($query) => $query->where('name', 'Supervisor')->where('guard_name', 'web'))
            ->whereHas('employee', function ($query) use ($employee) {
                $query
                    ->where('department', $employee->department)
                    ->where('section', $employee->section)
                    ->where('id', '!=', $employee->id);
            })
            ->orderBy('name')
            ->first();

        $manager = User::query()
            ->with('employee')
            ->whereHas('roles', fn ($query) => $query->where('name', 'Manager')->where('guard_name', 'web'))
            ->whereHas('employee', function ($query) use ($employee) {
                $query
                    ->where('department', $employee->department)
                    ->where('id', '!=', $employee->id);
            })
            ->orderBy('name')
            ->first();

        $approvers = [];

        if ($supervisor) {
            $approvers[] = ['level' => 'Supervisor', 'user' => $supervisor];
        }

        if ($manager) {
            $approvers[] = ['level' => 'Manager', 'user' => $manager];
        }

        if ($approvers === []) {
            throw ValidationException::withMessages([
                'employee_id' => ['No leave approver is configured for this employee\'s department and section.'],
            ]);
        }

        return $approvers;
    }

    public function initialize(LeaveRequest $leaveRequest): LeaveRequest
    {
        $leaveRequest->loadMissing('employee');
        $approvers = $this->resolveApprovers($leaveRequest->employee);

        foreach ($approvers as $index => $approver) {
            $leaveRequest->approvals()->create([
                'approver_user_id' => $approver['user']->id,
                'approval_level' => $approver['level'],
                'status' => $index === 0 ? 'Pending' : 'Queued',
            ]);
        }

        $leaveRequest->forceFill([
            'status' => 'Pending',
            'current_approver_user_id' => $approvers[0]['user']->id,
            'current_approval_level' => $approvers[0]['level'],
            'submitted_at' => now(),
            'approved_at' => null,
            'rejected_at' => null,
            'final_approver_user_id' => null,
            'final_approver_notes' => null,
        ])->save();

        return $leaveRequest->refresh()->load(['employee.user.roles', 'leaveType', 'approvals.approver.employee', 'approvals.approver.roles', 'currentApprover.employee', 'currentApprover.roles', 'finalApprover.employee', 'finalApprover.roles']);
    }
}
