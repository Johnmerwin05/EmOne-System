<?php

namespace App\Services;

use App\Http\Resources\LeaveRequestResource;
use App\Models\Employee;
use App\Models\LeaveRequest;
use App\Models\LeaveType;
use App\Models\User;
use App\Support\LeaveBalanceService;
use App\Support\LeaveRequestWorkflow;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class LeaveRequestService
{
    public function __construct(
        protected LeaveBalanceService $leaveBalanceService,
        protected LeaveRequestWorkflow $workflow,
        protected LeaveTypeService $leaveTypeService,
    ) {}

    public function listForEmployee(User $user, array $filters, int $perPage = 10, int $page = 1): array
    {
        $employee = $this->employeeForUser($user);
        $balanceSummary = $this->leaveBalanceService->syncEmployeeBalances($employee);

        $query = LeaveRequest::query()
            ->with($this->relations())
            ->where('employee_id', $employee->id)
            ->when($filters['search'] !== '', function (Builder $builder) use ($filters) {
                $builder->where(function (Builder $query) use ($filters) {
                    $query
                        ->where('reason', 'like', '%'.$filters['search'].'%')
                        ->orWhere('leave_type', 'like', '%'.$filters['search'].'%');
                });
            })
            ->when($filters['status'] !== '', fn (Builder $builder) => $builder->where('status', $filters['status']))
            ->when($filters['leave_type_id'] !== '', fn (Builder $builder) => $builder->where('leave_type_id', (int) $filters['leave_type_id']));

        $leaveRequests = $query
            ->latest('submitted_at')
            ->latest('id')
            ->paginate($perPage, ['*'], 'page', $page);
        $this->attachComputedBalances($employee, $balanceSummary);
        $leaveRequests->getCollection()->each(fn (LeaveRequest $leaveRequest) => $this->attachComputedBalances($leaveRequest->employee, $balanceSummary));

        return [
            'data' => LeaveRequestResource::collection($leaveRequests->getCollection())->resolve(),
            'meta' => [
                'current_page' => $leaveRequests->currentPage(),
                'last_page' => $leaveRequests->lastPage(),
                'per_page' => $leaveRequests->perPage(),
                'total' => $leaveRequests->total(),
                'from' => $leaveRequests->firstItem(),
                'to' => $leaveRequests->lastItem(),
            ],
            'filters' => $filters,
            'options' => [
                'statuses' => ['Pending', 'Approved', 'Rejected'],
                'leave_types' => $this->leaveTypeService->options(),
            ],
            'employee' => [
                'id' => $employee->id,
                'employee_code' => $employee->employee_code,
                'full_name' => $employee->full_name,
                'department' => $employee->department,
                'section' => $employee->section,
                'vacation_leave_balance' => $balanceSummary['vacation_leave_balance'],
                'sick_leave_balance' => $balanceSummary['sick_leave_balance'],
                'leave_balances' => $balanceSummary['items'],
            ],
            'approval_queue' => LeaveRequestResource::collection(
                $this->approvalQueueForUser($user)->get()
            )->resolve(),
        ];
    }

    public function createForAuthenticatedEmployee(User $user, array $data): LeaveRequest
    {
        $employee = $this->employeeForUser($user);
        $leaveType = LeaveType::query()->findOrFail((int) $data['leave_type_id']);

        return DB::transaction(function () use ($employee, $leaveType, $data) {
            $leaveRequest = LeaveRequest::query()->create([
                'employee_id' => $employee->id,
                'leave_type_id' => $leaveType->id,
                'leave_type' => $leaveType->leave_type_name,
                'start_date' => $data['start_date'],
                'end_date' => $data['end_date'],
                'number_of_days' => $data['number_of_days'],
                'reason' => $data['reason'],
            ]);

            return $this->workflow->initialize($leaveRequest);
        });
    }

    public function updateForAuthenticatedEmployee(User $user, LeaveRequest $leaveRequest, array $data): LeaveRequest
    {
        $employee = $this->employeeForUser($user);
        $this->ensureOwnedByEmployee($leaveRequest, $employee);
        $this->ensureEditable($leaveRequest);

        $leaveType = LeaveType::query()->findOrFail((int) $data['leave_type_id']);

        return DB::transaction(function () use ($leaveRequest, $leaveType, $data) {
            $leaveRequest->update([
                'leave_type_id' => $leaveType->id,
                'leave_type' => $leaveType->leave_type_name,
                'start_date' => $data['start_date'],
                'end_date' => $data['end_date'],
                'number_of_days' => $data['number_of_days'],
                'reason' => $data['reason'],
            ]);

            $leaveRequest->approvals()->delete();

            return $this->workflow->initialize($leaveRequest->fresh());
        });
    }

    public function deleteForAuthenticatedEmployee(User $user, LeaveRequest $leaveRequest): void
    {
        $employee = $this->employeeForUser($user);
        $this->ensureOwnedByEmployee($leaveRequest, $employee);
        $this->ensureEditable($leaveRequest);
        $leaveRequest->delete();
    }

    public function showForAuthenticatedEmployee(User $user, LeaveRequest $leaveRequest): LeaveRequest
    {
        $employee = $this->employeeForUser($user);
        $this->ensureOwnedByEmployee($leaveRequest, $employee);
        $this->attachComputedBalances($employee, $this->leaveBalanceService->syncEmployeeBalances($employee));

        return $leaveRequest->load($this->relations());
    }

    public function decide(User $user, LeaveRequest $leaveRequest, array $data): LeaveRequest
    {
        $leaveRequest->load($this->relations());

        if ((int) $leaveRequest->current_approver_user_id !== (int) $user->id || $leaveRequest->status !== 'Pending') {
            throw ValidationException::withMessages([
                'decision' => ['You are not the active approver for this leave request.'],
            ]);
        }

        return DB::transaction(function () use ($leaveRequest, $data, $user) {
            $activeApproval = $leaveRequest->approvals()
                ->where('approver_user_id', $user->id)
                ->where('status', 'Pending')
                ->firstOrFail();

            if ($data['decision'] === 'reject') {
                $activeApproval->update([
                    'status' => 'Rejected',
                    'remarks' => $data['remarks'] ?? null,
                    'acted_at' => now(),
                ]);

                $leaveRequest->update([
                    'status' => 'Rejected',
                    'current_approver_user_id' => null,
                    'current_approval_level' => null,
                    'final_approver_user_id' => $user->id,
                    'final_approver_notes' => $data['remarks'] ?? null,
                    'rejected_at' => now(),
                    'approved_at' => null,
                ]);

                $this->leaveBalanceService->syncEmployeeBalances($leaveRequest->employee);

                return $leaveRequest->fresh($this->relations());
            }

            $leaveType = $leaveRequest->leaveType ?? LeaveType::query()->findOrFail((int) $leaveRequest->leave_type_id);
            $availableBalance = $this->leaveBalanceService->availableBalance(
                $leaveRequest->employee,
                $leaveType,
            );
            $deductionAmount = $this->leaveBalanceService->deductionAmount(
                $leaveType,
                (float) $leaveRequest->number_of_days,
            );

            if ($availableBalance !== INF && $availableBalance < $deductionAmount) {
                throw ValidationException::withMessages([
                    'decision' => ['The employee does not have enough leave balance for approval.'],
                ]);
            }

            $activeApproval->update([
                'status' => 'Approved',
                'remarks' => $data['remarks'] ?? null,
                'acted_at' => now(),
            ]);

            $nextApproval = $leaveRequest->approvals()
                ->where('status', 'Queued')
                ->orderByRaw("case approval_level when 'Supervisor' then 1 when 'Manager' then 2 else 3 end")
                ->first();

            if ($nextApproval) {
                $nextApproval->update(['status' => 'Pending']);
                $leaveRequest->update([
                    'current_approver_user_id' => $nextApproval->approver_user_id,
                    'current_approval_level' => $nextApproval->approval_level,
                    'final_approver_user_id' => null,
                    'final_approver_notes' => null,
                ]);

                return $leaveRequest->fresh($this->relations());
            }

            $leaveRequest->update([
                'status' => 'Approved',
                'current_approver_user_id' => null,
                'current_approval_level' => null,
                'final_approver_user_id' => $user->id,
                'final_approver_notes' => $data['remarks'] ?? null,
                'approved_at' => now(),
                'rejected_at' => null,
            ]);

            $this->leaveBalanceService->deductApprovedLeave($leaveRequest->fresh(['employee', 'leaveType']));

            return $leaveRequest->fresh($this->relations());
        });
    }

    protected function employeeForUser(User $user): Employee
    {
        $employee = $user->loadMissing('employee')->employee;

        if (! $employee) {
            throw ValidationException::withMessages([
                'employee' => ['The authenticated user is not linked to an employee profile.'],
            ]);
        }

        return $employee;
    }

    protected function ensureOwnedByEmployee(LeaveRequest $leaveRequest, Employee $employee): void
    {
        if ((int) $leaveRequest->employee_id !== (int) $employee->id) {
            abort(403);
        }
    }

    protected function ensureEditable(LeaveRequest $leaveRequest): void
    {
        if ($leaveRequest->status === 'Approved') {
            throw ValidationException::withMessages([
                'leave_request' => ['Approved leave requests can no longer be modified.'],
            ]);
        }
    }

    protected function relations(): array
    {
        return [
            'employee.user.roles',
            'leaveType',
            'approvals.approver.employee',
            'approvals.approver.roles',
            'currentApprover.employee',
            'currentApprover.roles',
            'finalApprover.employee',
            'finalApprover.roles',
        ];
    }

    protected function approvalQueueForUser(User $user)
    {
        $user->loadMissing('employee', 'roles');

        if (! $user->employee || (! $user->isSupervisor() && ! $user->isManager() && ! $user->isAdminLike())) {
            return LeaveRequest::query()->whereRaw('1 = 0');
        }

        return LeaveRequest::query()
            ->with($this->relations())
            ->where('status', 'Pending')
            ->where('current_approver_user_id', $user->id)
            ->latest('submitted_at')
            ->latest('id');
    }

    protected function attachComputedBalances(Employee $employee, array $summary): void
    {
        $employee->setAttribute('computed_leave_balances', $summary);
    }
}
