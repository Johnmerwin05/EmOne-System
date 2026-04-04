<?php

namespace App\Services;

use App\Http\Resources\LeaveRequestResource;
use App\Models\Employee;
use App\Models\LeaveRequest;
use App\Models\LeaveType;
use App\Models\User;
use App\Support\LeaveBalanceService;
use App\Support\LeaveRequestWorkflow;
use App\Support\RealtimePublisher;
use App\Support\UserActivity;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class LeaveRequestService
{
    public function __construct(
        protected LeaveBalanceService $leaveBalanceService,
        protected LeaveRequestWorkflow $workflow,
        protected LeaveTypeService $leaveTypeService,
        protected RealtimePublisher $realtimePublisher,
    ) {}

    public function listForEmployee(User $user, array $filters, int $perPage = 10, int $page = 1): array
    {
        $employee = $this->employeeForUser($user);
        $balanceSummary = $this->leaveBalanceService->summaryForEmployee($employee);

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
                $this->approvalQueueForUser($user)->limit(5)->get()
            )->resolve(),
        ];
    }

    public function listApprovalsForUser(User $user, array $filters, int $perPage = 10, int $page = 1): array
    {
        $query = $this->visibleLeaveRequestsQueryForUser($user, $filters['search'] ?? null)
            ->when($filters['status'] !== '', fn (Builder $builder) => $builder->where('status', $filters['status']))
            ->when(
                $filters['request_type'] !== '' && $filters['request_type'] !== 'leave',
                fn (Builder $builder) => $builder->whereRaw('1 = 0')
            );

        $leaveRequests = $query
            ->latest('submitted_at')
            ->latest('id')
            ->paginate($perPage, ['*'], 'page', $page);

        $employeeSummaries = [];

        $leaveRequests->getCollection()->each(function (LeaveRequest $leaveRequest) use (&$employeeSummaries) {
            if ($leaveRequest->employee) {
                $summary = $employeeSummaries[$leaveRequest->employee->id]
                    ??= $this->leaveBalanceService->summaryForEmployee($leaveRequest->employee);
                $this->attachComputedBalances($leaveRequest->employee, $summary);
            }
        });

        $roleScope = $this->approvalScopeForUser($user);
        $canDecide = $user->isSupervisor() || $user->isManager() || $user->isAdminLike();
        $statusCounts = (clone $query)
            ->reorder()
            ->selectRaw('status, count(*) as aggregate')
            ->groupBy('status')
            ->pluck('aggregate', 'status');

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
                'request_types' => [
                    ['value' => 'leave', 'label' => 'Leave Request'],
                ],
            ],
            'summary' => [
                'pending' => (int) ($statusCounts['Pending'] ?? 0),
                'approved' => (int) ($statusCounts['Approved'] ?? 0),
                'rejected' => (int) ($statusCounts['Rejected'] ?? 0),
                'actionable' => $canDecide
                    ? (clone $query)
                        ->where('status', 'Pending')
                        ->where('current_approver_user_id', $user->id)
                        ->count()
                    : 0,
            ],
            'permissions' => [
                'can_decide' => $canDecide,
                'role_scope' => $roleScope['label'],
                'role_scope_description' => $roleScope['description'],
                'can_view_team_requests' => $roleScope['key'] !== 'self',
            ],
            'polling' => [
                'interval_ms' => 45000,
            ],
            'sources' => [
                'leave_enabled' => true,
                'overtime_enabled' => false,
            ],
        ];
    }

    public function createForAuthenticatedEmployee(User $user, array $data): LeaveRequest
    {
        $employee = $this->employeeForUser($user);
        $leaveType = LeaveType::query()->findOrFail((int) $data['leave_type_id']);

        $leaveRequest = DB::transaction(function () use ($employee, $leaveType, $data) {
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

        return $this->syncRealtimeAfterLeaveRequestChange(
            $leaveRequest->fresh($this->relations()),
            'submitted',
            $user,
        );
    }

    public function updateForAuthenticatedEmployee(User $user, LeaveRequest $leaveRequest, array $data): LeaveRequest
    {
        $employee = $this->employeeForUser($user);
        $this->ensureOwnedByEmployee($leaveRequest, $employee);
        $this->ensureEditable($leaveRequest);

        $leaveType = LeaveType::query()->findOrFail((int) $data['leave_type_id']);

        $leaveRequest = DB::transaction(function () use ($leaveRequest, $leaveType, $data) {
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

        return $this->syncRealtimeAfterLeaveRequestChange(
            $leaveRequest->fresh($this->relations()),
            'resubmitted',
            $user,
        );
    }

    public function deleteForAuthenticatedEmployee(User $user, LeaveRequest $leaveRequest): void
    {
        $employee = $this->employeeForUser($user);
        $this->ensureOwnedByEmployee($leaveRequest, $employee);
        $this->ensureEditable($leaveRequest);
        $leaveRequest->loadMissing($this->relations());
        $leaveRequest->delete();

        $this->leaveBalanceService->forgetEmployeeSummary($employee);
        $this->refreshUsers([$employee->user, $leaveRequest->currentApprover, $leaveRequest->finalApprover]);
        $this->realtimePublisher->broadcastLeaveRequestChanged($leaveRequest);
    }

    public function showForAuthenticatedEmployee(User $user, LeaveRequest $leaveRequest): LeaveRequest
    {
        $employee = $this->employeeForUser($user);
        $this->ensureOwnedByEmployee($leaveRequest, $employee);
        $this->attachComputedBalances($employee, $this->leaveBalanceService->summaryForEmployee($employee));

        return $leaveRequest->load($this->relations());
    }

    public function decide(User $user, LeaveRequest $leaveRequest, array $data): LeaveRequest
    {
        $leaveRequest->load($this->relations());

        if (! $user->isSupervisor() && ! $user->isManager() && ! $user->isAdminLike()) {
            throw ValidationException::withMessages([
                'decision' => ['You are not allowed to approve or reject leave requests.'],
            ]);
        }

        if (! $this->canViewLeaveRequest($user, $leaveRequest)) {
            abort(403);
        }

        if ((int) $leaveRequest->current_approver_user_id !== (int) $user->id || $leaveRequest->status !== 'Pending') {
            throw ValidationException::withMessages([
                'decision' => ['You are not the active approver for this leave request.'],
            ]);
        }

        $leaveRequest = DB::transaction(function () use ($leaveRequest, $data, $user) {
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

                return $leaveRequest->fresh($this->relations());
            }

            $leaveType = $leaveRequest->leaveType ?? LeaveType::query()->findOrFail((int) $leaveRequest->leave_type_id);
            $availableBalance = $this->leaveBalanceService->availableBalance($leaveRequest->employee, $leaveType);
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

        return $this->syncRealtimeAfterLeaveRequestChange(
            $leaveRequest,
            $data['decision'] === 'approve' ? 'approved' : 'rejected',
            $user,
        );
    }

    public function initialEmployeeListPayload(User $user): array
    {
        return $this->listForEmployee($user, [
            'search' => '',
            'status' => '',
            'leave_type_id' => '',
        ]);
    }

    public function initialApprovalsPayload(User $user): array
    {
        return $this->listApprovalsForUser($user, [
            'search' => '',
            'status' => '',
            'request_type' => '',
        ]);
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
            'employee:id,employee_code,first_name,middle_name,last_name,department,section,position',
            'employee.user:id,employee_id,name',
            'leaveType:id,leave_type_code,leave_type_name,default_allocation,allocation_type,accrual_rate,yearly_cap,accrual_start_policy,reset_cycle,carry_over_policy',
            'approvals:id,leave_request_id,approver_user_id,approval_level,status,remarks,acted_at',
            'approvals.approver:id,name,employee_id',
            'approvals.approver.employee:id,department,section',
            'approvals.approver.roles:id,name',
            'currentApprover:id,name,employee_id',
            'currentApprover.employee:id,department,section',
            'currentApprover.roles:id,name',
            'finalApprover:id,name,employee_id',
            'finalApprover.employee:id,department,section',
            'finalApprover.roles:id,name',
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

    protected function visibleLeaveRequestsQueryForUser(User $user, ?string $search = null): Builder
    {
        $user->loadMissing('employee', 'roles');

        $query = LeaveRequest::query()
            ->with($this->relations())
            ->with('employee');

        if ($user->isAdminLike()) {
            return $query->search($search);
        }

        $employee = $user->employee;

        if (! $employee) {
            return $query->whereRaw('1 = 0');
        }

        if ($user->isManager()) {
            return $query
                ->whereHas('employee', fn (Builder $builder) => $builder->where('department', $employee->department))
                ->search($search);
        }

        if ($user->isSupervisor()) {
            return $query
                ->whereHas('employee', function (Builder $builder) use ($employee) {
                    $builder
                        ->where('department', $employee->department)
                        ->where('section', $employee->section);
                })
                ->search($search);
        }

        return $query
            ->where('employee_id', $employee->id)
            ->search($search);
    }

    protected function canViewLeaveRequest(User $user, LeaveRequest $leaveRequest): bool
    {
        $user->loadMissing('employee', 'roles');
        $leaveRequest->loadMissing('employee');

        if ($user->isAdminLike()) {
            return true;
        }

        $employee = $user->employee;

        if (! $employee || ! $leaveRequest->employee) {
            return false;
        }

        if ($user->isManager()) {
            return $leaveRequest->employee->department === $employee->department;
        }

        if ($user->isSupervisor()) {
            return $leaveRequest->employee->department === $employee->department
                && $leaveRequest->employee->section === $employee->section;
        }

        return (int) $leaveRequest->employee_id === (int) $employee->id;
    }

    protected function approvalScopeForUser(User $user): array
    {
        $user->loadMissing('employee', 'roles');

        if ($user->isAdminLike()) {
            return [
                'key' => 'all',
                'label' => 'All requests',
                'description' => 'You can review requests across all departments and sections.',
            ];
        }

        if ($user->isManager()) {
            $department = $user->employee?->department ?: 'your department';

            return [
                'key' => 'department',
                'label' => 'Department requests',
                'description' => "You can review requests for employees in {$department}.",
            ];
        }

        if ($user->isSupervisor()) {
            $department = $user->employee?->department ?: 'your department';
            $section = $user->employee?->section ?: 'your section';

            return [
                'key' => 'section',
                'label' => 'Department and section requests',
                'description' => "You can review requests for employees in {$department} / {$section}.",
            ];
        }

        return [
            'key' => 'self',
            'label' => 'My requests',
            'description' => 'You can only view requests that you submitted.',
        ];
    }

    protected function attachComputedBalances(Employee $employee, array $summary): void
    {
        $employee->setAttribute('computed_leave_balances', $summary);
    }

    protected function syncRealtimeAfterLeaveRequestChange(LeaveRequest $leaveRequest, string $action, ?User $actor = null): LeaveRequest
    {
        $leaveRequest->loadMissing($this->relations());
        $this->leaveBalanceService->forgetEmployeeSummary($leaveRequest->employee);

        $users = collect([
            $leaveRequest->employee?->user,
            $leaveRequest->currentApprover,
            $leaveRequest->finalApprover,
        ])->filter();

        $this->refreshUsers($users);
        $this->realtimePublisher->broadcastLeaveRequestChanged($leaveRequest);
        $this->dispatchLeaveNotifications($leaveRequest, $users, $action, $actor);

        return $leaveRequest;
    }

    protected function dispatchLeaveNotifications(LeaveRequest $leaveRequest, Collection $users, string $action, ?User $actor = null): void
    {
        $title = sprintf(
            '%s leave request',
            $leaveRequest->employee?->full_name ?? 'Employee',
        );

        $meta = [
            'leave_request_id' => $leaveRequest->id,
            'status' => $leaveRequest->status,
            'action' => $action,
        ];

        $users
            ->filter(fn ($user) => $user instanceof User)
            ->unique('id')
            ->each(function (User $recipient) use ($leaveRequest, $action, $actor, $title, $meta) {
                $message = $this->buildLeaveNotificationMessage($leaveRequest, $recipient, $action, $actor);

                if ($message === null) {
                    return;
                }

                $this->realtimePublisher->notifyUsers(
                    [$recipient],
                    $title,
                    $message,
                    '/portal/leave-request',
                    'leave',
                    $meta,
                );
            });
    }

    protected function buildLeaveNotificationMessage(LeaveRequest $leaveRequest, User $recipient, string $action, ?User $actor = null): ?string
    {
        $requestorName = $leaveRequest->employee?->full_name ?? 'The employee';
        $currentLevel = $leaveRequest->current_approval_level;
        $actorLabel = $actor ? $this->approvalActorLabel($actor) : 'approver';
        $requestLabel = (int) $recipient->id === (int) $leaveRequest->employee?->user?->id
            ? 'Your'
            : "{$requestorName}'s";

        return match ($action) {
            'submitted' => (int) $recipient->id === (int) $leaveRequest->employee?->user?->id
                ? "{$requestLabel} leave request is pending {$currentLevel} approval."
                : "{$requestLabel} leave request is pending your {$currentLevel} approval.",
            'resubmitted' => (int) $recipient->id === (int) $leaveRequest->employee?->user?->id
                ? "{$requestLabel} leave request was updated and is pending {$currentLevel} approval."
                : "{$requestLabel} leave request was updated and is pending your {$currentLevel} approval.",
            'approved' => $leaveRequest->status === 'Pending'
                ? ((int) $recipient->id === (int) $leaveRequest->employee?->user?->id
                    ? "{$requestLabel} leave request was approved by {$actorLabel} and is now pending {$leaveRequest->current_approval_level} approval."
                    : "{$requestLabel} leave request was approved by {$actorLabel} and is now pending your {$leaveRequest->current_approval_level} approval.")
                : ((int) $recipient->id === (int) $leaveRequest->employee?->user?->id
                    ? "{$requestLabel} leave request was fully approved by {$actorLabel}."
                    : "{$requestLabel} leave request was fully approved."),
            'rejected' => (int) $recipient->id === (int) $leaveRequest->employee?->user?->id
                ? "{$requestLabel} leave request was rejected by {$actorLabel}."
                : "{$requestLabel} leave request was rejected.",
            default => null,
        };
    }

    protected function approvalActorLabel(User $user): string
    {
        if ($user->isAdminLike()) {
            return 'System Admin';
        }

        if ($user->isManager()) {
            return 'Manager';
        }

        if ($user->isSupervisor()) {
            return 'Supervisor';
        }

        return $user->name;
    }

    protected function refreshUsers(iterable $users): void
    {
        Collection::make($users)
            ->filter(fn ($user) => $user instanceof User)
            ->unique('id')
            ->each(function (User $user) {
                UserActivity::forgetCachedDashboard($user);
                $this->realtimePublisher->broadcastDashboard($user->fresh(['employee', 'roles']));
            });
    }
}
