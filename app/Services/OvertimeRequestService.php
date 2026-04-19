<?php

namespace App\Services;

use App\Http\Resources\OvertimeRequestResource;
use App\Models\Employee;
use App\Models\OvertimeRequest;
use App\Models\User;
use App\Support\OvertimeRequestWorkflow;
use App\Support\RealtimePublisher;
use App\Support\UserActivity;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class OvertimeRequestService
{
    public function __construct(
        protected OvertimeRequestWorkflow $workflow,
        protected RealtimePublisher $realtimePublisher,
    ) {}

    public function listForEmployee(User $user, array $filters, int $perPage = 10, int $page = 1): array
    {
        $employee = $this->employeeForUser($user);

        $query = OvertimeRequest::query()
            ->with($this->relations())
            ->where('employee_id', $employee->id)
            ->search($filters['search'] ?? null)
            ->when($filters['status'] !== '', fn (Builder $builder) => $builder->where('status', $filters['status']))
            ->when($filters['filing_type'] !== '', fn (Builder $builder) => $builder->where('filing_type', $filters['filing_type']));

        $overtimeRequests = $query
            ->latest('submitted_at')
            ->latest('id')
            ->paginate($perPage, ['*'], 'page', $page);

        return [
            'data' => OvertimeRequestResource::collection($overtimeRequests->getCollection())->resolve(),
            'meta' => [
                'current_page' => $overtimeRequests->currentPage(),
                'last_page' => $overtimeRequests->lastPage(),
                'per_page' => $overtimeRequests->perPage(),
                'total' => $overtimeRequests->total(),
                'from' => $overtimeRequests->firstItem(),
                'to' => $overtimeRequests->lastItem(),
            ],
            'filters' => $filters,
            'options' => [
                'statuses' => ['Pending', 'Approved', 'Rejected'],
                'filing_types' => [
                    ['value' => 'advance', 'label' => 'Advance filing'],
                    ['value' => 'delayed', 'label' => 'Delayed filing'],
                ],
            ],
            'employee' => [
                'id' => $employee->id,
                'employee_code' => $employee->employee_code,
                'full_name' => $employee->full_name,
                'department' => $employee->department,
                'section' => $employee->section,
                'position' => $employee->position,
            ],
            'approval_queue' => OvertimeRequestResource::collection(
                $this->approvalQueueForUser($user)->limit(5)->get()
            )->resolve(),
        ];
    }

    public function createForAuthenticatedEmployee(User $user, array $data): OvertimeRequest
    {
        $employee = $this->employeeForUser($user);

        $overtimeRequest = DB::transaction(function () use ($employee, $data) {
            $overtimeRequest = OvertimeRequest::query()->create([
                'employee_id' => $employee->id,
                'overtime_date' => $data['overtime_date'],
                'start_time' => $data['start_time'],
                'end_time' => $data['end_time'],
                'filing_type' => $data['filing_type'],
                'requested_hours' => $this->calculateRequestedHours(
                    $data['start_time'],
                    $data['end_time'],
                ),
                'reason' => $data['reason'],
            ]);

            return $this->workflow->initialize($overtimeRequest);
        });

        return $this->syncRealtimeAfterOvertimeRequestChange(
            $overtimeRequest->fresh($this->relations()),
            'submitted',
            $user,
        );
    }

    public function updateForAuthenticatedEmployee(User $user, OvertimeRequest $overtimeRequest, array $data): OvertimeRequest
    {
        $employee = $this->employeeForUser($user);
        $this->ensureOwnedByEmployee($overtimeRequest, $employee);
        $this->ensureEditable($overtimeRequest);

        $overtimeRequest = DB::transaction(function () use ($overtimeRequest, $data) {
            $overtimeRequest->update([
                'overtime_date' => $data['overtime_date'],
                'start_time' => $data['start_time'],
                'end_time' => $data['end_time'],
                'filing_type' => $data['filing_type'],
                'requested_hours' => $this->calculateRequestedHours(
                    $data['start_time'],
                    $data['end_time'],
                ),
                'reason' => $data['reason'],
            ]);

            $overtimeRequest->approvals()->delete();

            return $this->workflow->initialize($overtimeRequest->fresh());
        });

        return $this->syncRealtimeAfterOvertimeRequestChange(
            $overtimeRequest->fresh($this->relations()),
            'resubmitted',
            $user,
        );
    }

    public function deleteForAuthenticatedEmployee(User $user, OvertimeRequest $overtimeRequest): void
    {
        $employee = $this->employeeForUser($user);
        $this->ensureOwnedByEmployee($overtimeRequest, $employee);
        $this->ensureEditable($overtimeRequest);
        $overtimeRequest->loadMissing($this->relations());
        $overtimeRequest->delete();

        $this->refreshUsers([$employee->user, $overtimeRequest->currentApprover, $overtimeRequest->finalApprover]);
        $this->realtimePublisher->broadcastOvertimeRequestChanged($overtimeRequest);
    }

    public function showForAuthenticatedEmployee(User $user, OvertimeRequest $overtimeRequest): OvertimeRequest
    {
        $employee = $this->employeeForUser($user);
        $this->ensureOwnedByEmployee($overtimeRequest, $employee);

        return $overtimeRequest->load($this->relations());
    }

    public function decide(User $user, OvertimeRequest $overtimeRequest, array $data): OvertimeRequest
    {
        $overtimeRequest->load($this->relations());

        if (! $user->isSupervisor() && ! $user->isManager() && ! $user->isAdminLike()) {
            throw ValidationException::withMessages([
                'decision' => ['You are not allowed to approve or reject overtime requests.'],
            ]);
        }

        if (! $this->canViewOvertimeRequest($user, $overtimeRequest)) {
            abort(403);
        }

        if ((int) $overtimeRequest->current_approver_user_id !== (int) $user->id || $overtimeRequest->status !== 'Pending') {
            throw ValidationException::withMessages([
                'decision' => ['You are not the active approver for this overtime request.'],
            ]);
        }

        $overtimeRequest = DB::transaction(function () use ($overtimeRequest, $data, $user) {
            $activeApproval = $overtimeRequest->approvals()
                ->where('approver_user_id', $user->id)
                ->where('status', 'Pending')
                ->firstOrFail();

            if ($data['decision'] === 'reject') {
                $activeApproval->update([
                    'status' => 'Rejected',
                    'remarks' => $data['remarks'] ?? null,
                    'acted_at' => now(),
                ]);

                $overtimeRequest->update([
                    'status' => 'Rejected',
                    'current_approver_user_id' => null,
                    'current_approval_level' => null,
                    'final_approver_user_id' => $user->id,
                    'final_approver_notes' => $data['remarks'] ?? null,
                    'rejected_at' => now(),
                    'approved_at' => null,
                ]);

                return $overtimeRequest->fresh($this->relations());
            }

            $activeApproval->update([
                'status' => 'Approved',
                'remarks' => $data['remarks'] ?? null,
                'acted_at' => now(),
            ]);

            $nextApproval = $overtimeRequest->approvals()
                ->where('status', 'Queued')
                ->orderByRaw("case approval_level when 'Supervisor' then 1 when 'Manager' then 2 else 3 end")
                ->first();

            if ($nextApproval) {
                $nextApproval->update(['status' => 'Pending']);
                $overtimeRequest->update([
                    'current_approver_user_id' => $nextApproval->approver_user_id,
                    'current_approval_level' => $nextApproval->approval_level,
                    'final_approver_user_id' => null,
                    'final_approver_notes' => null,
                ]);

                return $overtimeRequest->fresh($this->relations());
            }

            $overtimeRequest->update([
                'status' => 'Approved',
                'current_approver_user_id' => null,
                'current_approval_level' => null,
                'final_approver_user_id' => $user->id,
                'final_approver_notes' => $data['remarks'] ?? null,
                'approved_at' => now(),
                'rejected_at' => null,
            ]);

            return $overtimeRequest->fresh($this->relations());
        });

        return $this->syncRealtimeAfterOvertimeRequestChange(
            $overtimeRequest,
            $data['decision'] === 'approve' ? 'approved' : 'rejected',
            $user,
        );
    }

    public function initialEmployeeListPayload(User $user): array
    {
        return $this->listForEmployee($user, [
            'search' => '',
            'status' => '',
            'filing_type' => '',
        ]);
    }

    public function approvalItemsForUser(User $user, array $filters)
    {
        return $this->visibleOvertimeRequestsQueryForUser($user, $filters['search'] ?? null)
            ->when($filters['status'] !== '', fn (Builder $builder) => $builder->where('status', $filters['status']))
            ->when(
                ($filters['request_type'] ?? '') !== '' && ($filters['request_type'] ?? '') !== 'overtime',
                fn (Builder $builder) => $builder->whereRaw('1 = 0')
            )
            ->get()
            ->map(fn (OvertimeRequest $overtimeRequest) => (new OvertimeRequestResource($overtimeRequest))->resolve())
            ->values();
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

    protected function ensureOwnedByEmployee(OvertimeRequest $overtimeRequest, Employee $employee): void
    {
        if ((int) $overtimeRequest->employee_id !== (int) $employee->id) {
            abort(403);
        }
    }

    protected function ensureEditable(OvertimeRequest $overtimeRequest): void
    {
        if ($overtimeRequest->status === 'Approved') {
            throw ValidationException::withMessages([
                'overtime_request' => ['Approved overtime requests can no longer be modified.'],
            ]);
        }
    }

    protected function relations(): array
    {
        return [
            'employee:id,employee_code,first_name,middle_name,last_name,department,section,position',
            'employee.user:id,employee_id,name',
            'approvals:id,overtime_request_id,approver_user_id,approval_level,status,remarks,acted_at',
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
            return OvertimeRequest::query()->whereRaw('1 = 0');
        }

        return OvertimeRequest::query()
            ->with($this->relations())
            ->where('status', 'Pending')
            ->where('current_approver_user_id', $user->id)
            ->latest('submitted_at')
            ->latest('id');
    }

    protected function visibleOvertimeRequestsQueryForUser(User $user, ?string $search = null): Builder
    {
        $user->loadMissing('employee', 'roles');

        $query = OvertimeRequest::query()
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

    protected function canViewOvertimeRequest(User $user, OvertimeRequest $overtimeRequest): bool
    {
        $user->loadMissing('employee', 'roles');
        $overtimeRequest->loadMissing('employee');

        if ($user->isAdminLike()) {
            return true;
        }

        $employee = $user->employee;

        if (! $employee || ! $overtimeRequest->employee) {
            return false;
        }

        if ($user->isManager()) {
            return $overtimeRequest->employee->department === $employee->department;
        }

        if ($user->isSupervisor()) {
            return $overtimeRequest->employee->department === $employee->department
                && $overtimeRequest->employee->section === $employee->section;
        }

        return (int) $overtimeRequest->employee_id === (int) $employee->id;
    }

    protected function syncRealtimeAfterOvertimeRequestChange(OvertimeRequest $overtimeRequest, string $action, ?User $actor = null): OvertimeRequest
    {
        $overtimeRequest->loadMissing($this->relations());

        $users = collect([
            $overtimeRequest->employee?->user,
            $overtimeRequest->currentApprover,
            $overtimeRequest->finalApprover,
        ])->filter();

        $this->refreshUsers($users);
        $this->realtimePublisher->broadcastOvertimeRequestChanged($overtimeRequest);
        $this->dispatchOvertimeNotifications($overtimeRequest, $users, $action, $actor);

        return $overtimeRequest;
    }

    protected function dispatchOvertimeNotifications(OvertimeRequest $overtimeRequest, Collection $users, string $action, ?User $actor = null): void
    {
        $title = sprintf('%s overtime request', $overtimeRequest->employee?->full_name ?? 'Employee');
        $meta = [
            'overtime_request_id' => $overtimeRequest->id,
            'status' => $overtimeRequest->status,
            'action' => $action,
        ];

        $users
            ->filter(fn ($user) => $user instanceof User)
            ->unique('id')
            ->each(function (User $recipient) use ($overtimeRequest, $action, $actor, $title, $meta) {
                $message = $this->buildOvertimeNotificationMessage($overtimeRequest, $recipient, $action, $actor);

                if ($message === null) {
                    return;
                }

                $this->realtimePublisher->notifyUsers(
                    [$recipient],
                    $title,
                    $message,
                    '/portal/overtime',
                    'overtime',
                    $meta,
                );
            });
    }

    protected function buildOvertimeNotificationMessage(OvertimeRequest $overtimeRequest, User $recipient, string $action, ?User $actor = null): ?string
    {
        $requestorName = $overtimeRequest->employee?->full_name ?? 'The employee';
        $currentLevel = $overtimeRequest->current_approval_level;
        $actorLabel = $actor ? $this->approvalActorLabel($actor) : 'approver';
        $requestLabel = (int) $recipient->id === (int) $overtimeRequest->employee?->user?->id
            ? 'Your'
            : "{$requestorName}'s";

        return match ($action) {
            'submitted' => (int) $recipient->id === (int) $overtimeRequest->employee?->user?->id
                ? "{$requestLabel} overtime request is pending {$currentLevel} approval."
                : "{$requestLabel} overtime request is pending your {$currentLevel} approval.",
            'resubmitted' => (int) $recipient->id === (int) $overtimeRequest->employee?->user?->id
                ? "{$requestLabel} overtime request was updated and is pending {$currentLevel} approval."
                : "{$requestLabel} overtime request was updated and is pending your {$currentLevel} approval.",
            'approved' => $overtimeRequest->status === 'Pending'
                ? ((int) $recipient->id === (int) $overtimeRequest->employee?->user?->id
                    ? "{$requestLabel} overtime request was approved by {$actorLabel} and is now pending {$overtimeRequest->current_approval_level} approval."
                    : "{$requestLabel} overtime request was approved by {$actorLabel} and is now pending your {$overtimeRequest->current_approval_level} approval.")
                : ((int) $recipient->id === (int) $overtimeRequest->employee?->user?->id
                    ? "{$requestLabel} overtime request was fully approved by {$actorLabel}."
                    : "{$requestLabel} overtime request was fully approved."),
            'rejected' => (int) $recipient->id === (int) $overtimeRequest->employee?->user?->id
                ? "{$requestLabel} overtime request was rejected by {$actorLabel}."
                : "{$requestLabel} overtime request was rejected.",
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

    protected function calculateRequestedHours(string $startTime, string $endTime): float
    {
        $start = CarbonImmutable::createFromFormat('H:i', $startTime);
        $end = CarbonImmutable::createFromFormat('H:i', $endTime);
        $minutes = $start->diffInMinutes($end);

        return round($minutes / 60, 2);
    }
}
