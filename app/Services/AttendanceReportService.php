<?php

namespace App\Services;

use App\Models\AttendanceLog;
use App\Models\Employee;
use App\Models\LeaveRequest;
use App\Models\LeaveType;
use App\Models\ScheduleAssignment;
use App\Models\User;
use App\Support\UserActivity;
use Carbon\CarbonImmutable;
use Carbon\CarbonPeriod;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

class AttendanceReportService
{
    public function __construct(protected ScheduleAssignmentService $scheduleAssignmentService) {}

    public function portalOptions(User $user): array
    {
        $timezone = UserActivity::resolveTimezone($user);
        $today = CarbonImmutable::now($timezone);
        $employees = $this->visibleEmployeesQuery($user)
            ->orderBy('last_name')
            ->orderBy('first_name')
            ->get();

        $defaultEmployeeIds = $user->employee
            ? [$user->employee->id]
            : $employees->take(1)->pluck('id')->all();

        return [
            'permissions' => [
                'can_select_employees' => $this->canSelectEmployees($user),
                'scope' => $this->reportScopeForUser($user),
            ],
            'employees' => $employees->map(fn (Employee $employee) => $this->serializeEmployeeOption($employee))->values()->all(),
            'default_filters' => [
                'start_date' => $today->startOfMonth()->format('Y-m-d'),
                'end_date' => $today->endOfMonth()->format('Y-m-d'),
                'employee_ids' => $defaultEmployeeIds,
            ],
        ];
    }

    public function generate(User $user, array $filters): array
    {
        $startDate = CarbonImmutable::parse((string) ($filters['start_date'] ?? ''))->startOfDay();
        $endDate = CarbonImmutable::parse((string) ($filters['end_date'] ?? ''))->startOfDay();

        if ($endDate->lt($startDate)) {
            throw ValidationException::withMessages([
                'end_date' => ['The end date must be on or after the start date.'],
            ]);
        }

        if ($startDate->diffInDays($endDate) > 62) {
            throw ValidationException::withMessages([
                'end_date' => ['Please keep the report period within 63 days for print readability.'],
            ]);
        }

        $requestedEmployeeIds = collect($filters['employee_ids'] ?? [])
            ->map(fn ($id) => (int) $id)
            ->filter(fn (int $id) => $id > 0)
            ->unique()
            ->values();

        if (! $this->canSelectEmployees($user)) {
            $requestedEmployeeIds = collect([$user->employee_id])->filter();
        } elseif ($requestedEmployeeIds->isEmpty() && $user->employee_id) {
            $requestedEmployeeIds = collect([$user->employee_id]);
        }

        $allowedEmployeeIds = $this->visibleEmployeesQuery($user)->pluck('employees.id');
        $disallowedEmployeeIds = $requestedEmployeeIds->diff($allowedEmployeeIds);

        if ($disallowedEmployeeIds->isNotEmpty()) {
            throw ValidationException::withMessages([
                'employee_ids' => ['You are not allowed to generate DTR reports for one or more selected employees.'],
            ]);
        }

        $employees = $this->visibleEmployeesQuery($user)
            ->when(
                $requestedEmployeeIds->isNotEmpty(),
                fn (Builder $query) => $query->whereIn('id', $requestedEmployeeIds->all())
            )
            ->orderBy('last_name')
            ->orderBy('first_name')
            ->get();

        if ($employees->isEmpty()) {
            throw ValidationException::withMessages([
                'employee_ids' => ['Select at least one employee to generate the report.'],
            ]);
        }

        $employeeIds = $employees->pluck('id');
        $attendanceLogs = AttendanceLog::query()
            ->whereIn('employee_id', $employeeIds)
            ->whereBetween('attendance_date', [$startDate->format('Y-m-d'), $endDate->format('Y-m-d')])
            ->orderBy('attendance_date')
            ->orderByDesc('clock_in_at')
            ->get();
        $leaveRequests = LeaveRequest::query()
            ->with('leaveType:id,leave_type_code,leave_type_name')
            ->whereIn('employee_id', $employeeIds)
            ->where('status', 'Approved')
            ->whereDate('start_date', '<=', $endDate->format('Y-m-d'))
            ->whereDate('end_date', '>=', $startDate->format('Y-m-d'))
            ->get();
        $assignments = ScheduleAssignment::query()
            ->with(['schedule', 'employees:id'])
            ->whereHas('employees', fn (Builder $query) => $query->whereIn('employees.id', $employeeIds))
            ->whereDate('start_date', '<=', $endDate->format('Y-m-d'))
            ->whereDate('end_date', '>=', $startDate->format('Y-m-d'))
            ->get();

        $logsByEmployee = $attendanceLogs->groupBy('employee_id');
        $leaveRequestsByEmployee = $leaveRequests->groupBy('employee_id');
        $assignmentsByEmployee = $assignments
            ->flatMap(function (ScheduleAssignment $assignment) {
                return $assignment->employees->map(fn (Employee $employee) => [
                    'employee_id' => $employee->id,
                    'assignment' => $assignment,
                ]);
            })
            ->groupBy('employee_id')
            ->map(fn (Collection $items) => $items->pluck('assignment')->values());
        $periodDays = iterator_to_array(CarbonPeriod::create($startDate, $endDate));

        return [
            'generated_at' => now()->toIso8601String(),
            'period' => [
                'start_date' => $startDate->format('Y-m-d'),
                'end_date' => $endDate->format('Y-m-d'),
                'label' => sprintf('%s to %s', $startDate->format('M d, Y'), $endDate->format('M d, Y')),
                'day_count' => count($periodDays),
            ],
            'legend' => $this->legend(),
            'employees' => $employees->map(function (Employee $employee) use ($logsByEmployee, $leaveRequestsByEmployee, $assignmentsByEmployee, $periodDays) {
                $employeeLogs = ($logsByEmployee->get($employee->id) ?? collect())
                    ->groupBy(fn (AttendanceLog $log) => optional($log->attendance_date)->format('Y-m-d'))
                    ->map(fn (Collection $items) => $items->first());
                $employeeLeaves = $leaveRequestsByEmployee->get($employee->id) ?? collect();
                $employeeAssignments = $assignmentsByEmployee->get($employee->id, collect());

                $rows = collect($periodDays)->map(function ($date) use ($employee, $employeeLogs, $employeeLeaves, $employeeAssignments) {
                    $date = CarbonImmutable::parse($date);
                    $dateKey = $date->format('Y-m-d');
                    /** @var AttendanceLog|null $log */
                    $log = $employeeLogs->get($dateKey);
                    $leaveRequest = $employeeLeaves->first(function (LeaveRequest $leaveRequest) use ($dateKey) {
                        return $leaveRequest->start_date?->format('Y-m-d') <= $dateKey
                            && $leaveRequest->end_date?->format('Y-m-d') >= $dateKey;
                    });
                    $schedule = $this->scheduleAssignmentService->resolveAssignmentForDate(
                        $employeeAssignments,
                        $date,
                        $employee,
                    );
                    $attendanceTags = $this->attendanceTags($log, $leaveRequest, $schedule, $date);

                    return [
                        'date' => $dateKey,
                        'day_name' => $date->format('D'),
                        'schedule' => $schedule ? [
                            'name' => $schedule['name'],
                            'time_in' => $schedule['time_in'],
                            'time_out' => $schedule['time_out'],
                        ] : null,
                        'clock_in_at' => optional($log?->clock_in_local)->toIso8601String(),
                        'clock_out_at' => optional($log?->clock_out_local)->toIso8601String(),
                        'worked_minutes' => $log?->worked_minutes,
                        'late_minutes' => $attendanceTags['late_minutes'],
                        'overtime_minutes' => $attendanceTags['overtime_minutes'],
                        'leave' => $leaveRequest ? [
                            'code' => $leaveRequest->leaveType?->leave_type_code ?: strtoupper(substr((string) $leaveRequest->leave_type, 0, 3)),
                            'label' => $leaveRequest->leaveType?->leave_type_name ?: $leaveRequest->leave_type,
                            'status' => $leaveRequest->status,
                        ] : null,
                        'annotations' => $attendanceTags['items'],
                        'notes' => $attendanceTags['notes'],
                        'tone' => $attendanceTags['tone'],
                    ];
                })->values();

                return [
                    'employee' => [
                        ...$this->serializeEmployeeOption($employee),
                        'employment_status' => $employee->employment_status,
                    ],
                    'rows' => $rows->all(),
                    'summary' => [
                        'present_days' => $rows->filter(fn (array $row) => $row['clock_in_at'] !== null)->count(),
                        'leave_days' => $rows->filter(fn (array $row) => $row['leave'] !== null)->count(),
                        'late_days' => $rows->filter(fn (array $row) => collect($row['annotations'])->contains(fn (array $item) => $item['code'] === 'LT'))->count(),
                        'half_days' => $rows->filter(fn (array $row) => collect($row['annotations'])->contains(fn (array $item) => $item['code'] === 'HD'))->count(),
                        'overtime_days' => $rows->filter(fn (array $row) => collect($row['annotations'])->contains(fn (array $item) => $item['code'] === 'OT'))->count(),
                        'worked_minutes' => (int) $rows->sum(fn (array $row) => (int) ($row['worked_minutes'] ?? 0)),
                        'late_minutes' => (int) $rows->sum(fn (array $row) => (int) ($row['late_minutes'] ?? 0)),
                        'overtime_minutes' => (int) $rows->sum(fn (array $row) => (int) ($row['overtime_minutes'] ?? 0)),
                    ],
                ];
            })->values()->all(),
        ];
    }

    protected function visibleEmployeesQuery(User $user): Builder
    {
        $user->loadMissing('employee.user.roles', 'roles');
        $query = Employee::query()->with(['user.roles']);

        if ($user->isAdminLike()) {
            return $query;
        }

        $employee = $user->employee;

        if (! $employee) {
            return $query->whereRaw('1 = 0');
        }

        if ($user->isManager()) {
            return $query->where(function (Builder $builder) use ($employee) {
                $builder
                    ->whereKey($employee->id)
                    ->orWhere(function (Builder $subQuery) use ($employee) {
                        $subQuery
                            ->where('department', $employee->department)
                            ->whereKeyNot($employee->id)
                            ->where(function (Builder $roleQuery) {
                                $roleQuery
                                    ->whereDoesntHave('user.roles', fn (Builder $builder) => $builder->whereIn('name', ['Manager', 'Admin', 'System Admin']))
                                    ->orWhereDoesntHave('user');
                            });
                    });
            });
        }

        if ($user->isSupervisor()) {
            return $query
                ->where(function (Builder $builder) use ($employee) {
                    $builder
                        ->whereKey($employee->id)
                        ->orWhere(function (Builder $subQuery) use ($employee) {
                            $subQuery
                                ->where('department', $employee->department)
                                ->where('section', $employee->section)
                                ->whereKeyNot($employee->id)
                                ->where(function (Builder $roleQuery) {
                                    $roleQuery
                                        ->whereDoesntHave('user.roles', fn (Builder $builder) => $builder->whereIn('name', ['Supervisor', 'Manager', 'Admin', 'System Admin']))
                                        ->orWhereDoesntHave('user');
                                });
                        });
                });
        }

        return $query->whereKey($employee->id);
    }

    protected function serializeEmployeeOption(Employee $employee): array
    {
        return [
            'id' => $employee->id,
            'employee_code' => $employee->employee_code,
            'full_name' => $employee->full_name,
            'department' => $employee->department,
            'section' => $employee->section,
            'position' => $employee->position,
            'role' => $employee->user?->roles->first()?->name,
        ];
    }

    protected function reportScopeForUser(User $user): array
    {
        if ($user->isAdminLike()) {
            return [
                'label' => 'All employees',
                'description' => 'You can generate DTR reports across the organization.',
            ];
        }

        if ($user->isManager()) {
            return [
                'label' => 'My team',
                'description' => 'You can generate DTR reports for yourself and employees within your department team.',
            ];
        }

        if ($user->isSupervisor()) {
            return [
                'label' => 'My section team',
                'description' => 'You can generate DTR reports for yourself and employees within your department and section, excluding your manager.',
            ];
        }

        return [
            'label' => 'My attendance',
            'description' => 'You can generate your own DTR report.',
        ];
    }

    protected function legend(): array
    {
        $leaveItems = LeaveType::query()
            ->orderBy('leave_type_name')
            ->get(['id', 'leave_type_code', 'leave_type_name'])
            ->map(fn (LeaveType $leaveType) => [
                'code' => $leaveType->leave_type_code,
                'label' => $leaveType->leave_type_name,
                'description' => sprintf('%s (%s)', $leaveType->leave_type_name, $leaveType->leave_type_code),
                'tone' => 'leave',
            ]);

        return $leaveItems
            ->concat([
                [
                    'code' => 'OT',
                    'label' => 'Overtime',
                    'description' => 'Worked beyond the scheduled shift.',
                    'tone' => 'overtime',
                ],
                [
                    'code' => 'LT',
                    'label' => 'Late',
                    'description' => 'Clocked in after the scheduled start time.',
                    'tone' => 'late',
                ],
                [
                    'code' => 'HD',
                    'label' => 'Half Day',
                    'description' => 'Worked half of the scheduled shift or less.',
                    'tone' => 'half-day',
                ],
                [
                    'code' => 'NWS',
                    'label' => 'No Work Schedule',
                    'description' => 'Attendance exists for a day without an assigned work schedule.',
                    'tone' => 'secondary',
                ],
            ])
            ->values()
            ->all();
    }

    protected function attendanceTags(?AttendanceLog $log, ?LeaveRequest $leaveRequest, ?array $schedule, CarbonImmutable $date): array
    {
        $items = [];
        $notes = [];
        $tone = 'default';
        $lateMinutes = null;
        $overtimeMinutes = null;

        if ($leaveRequest) {
            $items[] = [
                'code' => $leaveRequest->leaveType?->leave_type_code ?: strtoupper(substr((string) $leaveRequest->leave_type, 0, 3)),
                'label' => $leaveRequest->leaveType?->leave_type_name ?: $leaveRequest->leave_type,
                'tone' => 'leave',
            ];
            $notes[] = sprintf('Approved leave: %s', $leaveRequest->leaveType?->leave_type_name ?: $leaveRequest->leave_type);
            $tone = 'leave';
        }

        if ($log && ! $schedule && ($log->clock_in_at || $log->clock_out_at)) {
            $items[] = [
                'code' => 'NWS',
                'label' => 'No Work Schedule',
                'tone' => 'secondary',
            ];
            $notes[] = 'Attendance exists without an assigned work schedule.';
            $tone = $tone === 'leave' ? $tone : 'secondary';
        }

        if (! $log || ! $schedule) {
            return [
                'items' => $items,
                'notes' => $notes,
                'tone' => $tone,
                'late_minutes' => $lateMinutes,
                'overtime_minutes' => $overtimeMinutes,
            ];
        }

        $scheduledIn = CarbonImmutable::parse(sprintf('%s %s', $date->format('Y-m-d'), $schedule['time_in']));
        $scheduledOut = CarbonImmutable::parse(sprintf('%s %s', $date->format('Y-m-d'), $schedule['time_out']));

        if ($scheduledOut->lessThanOrEqualTo($scheduledIn)) {
            $scheduledOut = $scheduledOut->addDay();
        }

        $scheduledMinutes = max(1, $scheduledIn->diffInMinutes($scheduledOut));
        $clockIn = $log->clock_in_local;
        $clockOut = $log->clock_out_local;

        if ($clockIn && $clockIn->greaterThan($scheduledIn)) {
            $lateMinutes = $scheduledIn->diffInMinutes($clockIn);
            $items[] = [
                'code' => 'LT',
                'label' => 'Late',
                'tone' => 'late',
            ];
            $notes[] = sprintf('Late by %d minute%s.', $lateMinutes, $lateMinutes === 1 ? '' : 's');
            $tone = $tone === 'leave' ? $tone : 'late';
        }

        if ($log->worked_minutes !== null && $log->worked_minutes <= (int) floor($scheduledMinutes / 2)) {
            $items[] = [
                'code' => 'HD',
                'label' => 'Half Day',
                'tone' => 'half-day',
            ];
            $notes[] = 'Worked half of the scheduled shift or less.';
            $tone = $tone === 'leave' ? $tone : 'half-day';
        }

        if ($clockOut && $clockOut->greaterThan($scheduledOut)) {
            $overtimeMinutes = $scheduledOut->diffInMinutes($clockOut);
            $items[] = [
                'code' => 'OT',
                'label' => 'Overtime',
                'tone' => 'overtime',
            ];
            $notes[] = sprintf(
                'Rendered overtime of %d minute%s.',
                $overtimeMinutes,
                $overtimeMinutes === 1 ? '' : 's',
            );
            $tone = $tone === 'leave' ? $tone : 'overtime';
        }

        return [
            'items' => collect($items)->unique('code')->values()->all(),
            'notes' => array_values(array_unique($notes)),
            'tone' => $tone,
            'late_minutes' => $lateMinutes,
            'overtime_minutes' => $overtimeMinutes,
        ];
    }

    protected function canSelectEmployees(User $user): bool
    {
        return $user->isSupervisor() || $user->isManager() || $user->isAdminLike();
    }
}
