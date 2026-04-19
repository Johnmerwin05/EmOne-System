<?php

namespace App\Services;

use App\Models\AttendanceLog;
use App\Models\Employee;
use App\Models\LeaveRequest;
use App\Models\LeaveType;
use App\Models\OvertimeRequest;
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
    public function __construct(
        protected WorkCalendarService $workCalendarService,
        protected DTRCalculationService $dtrCalculationService,
    ) {}

    public function generateCutoffReports(User $user, array $filters): array
    {
        return collect(
            $this->resolveCutoffPeriods(
                CarbonImmutable::parse((string) ($filters['start_date'] ?? ''))->startOfDay(),
                CarbonImmutable::parse((string) ($filters['end_date'] ?? ''))->startOfDay(),
            )
        )->map(function (array $period) use ($user, $filters) {
            return $this->generateSingle($user, [
                ...$filters,
                'start_date' => $period['start_date'],
                'end_date' => $period['end_date'],
            ]);
        })->values()->all();
    }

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
        return $this->generateSingle($user, $filters);
    }

    public function generateWithProgress(User $user, array $filters, ?callable $progressCallback = null): array
    {
        return $this->generateSingle($user, $filters, $progressCallback);
    }

    protected function generateSingle(User $user, array $filters, ?callable $progressCallback = null): array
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

        $selectedEmployeeIds = $this->visibleEmployeesQuery($user)
            ->when(
                $requestedEmployeeIds->isNotEmpty(),
                fn (Builder $query) => $query->whereIn('id', $requestedEmployeeIds->all())
            )
            ->orderBy('last_name')
            ->orderBy('first_name')
            ->pluck('id')
            ->map(fn ($id) => (int) $id)
            ->values();

        if ($selectedEmployeeIds->isEmpty()) {
            throw ValidationException::withMessages([
                'employee_ids' => ['Select at least one employee to generate the report.'],
            ]);
        }

        $calendarDaysByDate = $this->calendarDaysByDate($startDate, $endDate);
        $employees = [];
        $validationIssues = [];
        $completedEmployees = 0;
        $totalEmployees = $selectedEmployeeIds->count();
        $selectedEmployeeIds
            ->chunk(50)
            ->each(function (Collection $chunkEmployeeIds) use (
                &$employees,
                &$validationIssues,
                &$completedEmployees,
                $totalEmployees,
                $startDate,
                $endDate,
                $calendarDaysByDate,
                $progressCallback,
            ) {
                $chunkIds = $chunkEmployeeIds->all();
                $orderMap = array_flip($chunkIds);

                $employeeChunk = Employee::query()
                    ->with(['user.roles'])
                    ->whereIn('id', $chunkIds)
                    ->get()
                    ->sortBy(fn (Employee $employee) => $orderMap[$employee->id] ?? PHP_INT_MAX)
                    ->values();

                $attendanceLogs = AttendanceLog::query()
                    ->whereIn('employee_id', $chunkIds)
                    ->whereBetween('attendance_date', [$startDate->format('Y-m-d'), $endDate->format('Y-m-d')])
                    ->orderBy('attendance_date')
                    ->orderByDesc('clock_in_at')
                    ->get();
                $overtimeRequests = OvertimeRequest::query()
                    ->whereIn('employee_id', $chunkIds)
                    ->where('status', 'Approved')
                    ->whereDate('overtime_date', '>=', $startDate->format('Y-m-d'))
                    ->whereDate('overtime_date', '<=', $endDate->format('Y-m-d'))
                    ->get();
                $leaveRequests = LeaveRequest::query()
                    ->with('leaveType:id,leave_type_code,leave_type_name')
                    ->whereIn('employee_id', $chunkIds)
                    ->where('status', 'Approved')
                    ->whereDate('start_date', '<=', $endDate->format('Y-m-d'))
                    ->whereDate('end_date', '>=', $startDate->format('Y-m-d'))
                    ->get();
                $assignments = ScheduleAssignment::query()
                    ->with(['schedule', 'employees:id'])
                    ->whereHas('employees', fn (Builder $query) => $query->whereIn('employees.id', $chunkIds))
                    ->whereDate('start_date', '<=', $endDate->format('Y-m-d'))
                    ->whereDate('end_date', '>=', $startDate->format('Y-m-d'))
                    ->get();

                $logsByEmployee = $attendanceLogs
                    ->groupBy('employee_id')
                    ->map(fn (Collection $items) => $items
                        ->groupBy(fn (AttendanceLog $log) => optional($log->attendance_date)->format('Y-m-d'))
                        ->map(fn (Collection $rows) => $rows->values()));
                $overtimeRequestsByEmployee = $overtimeRequests
                    ->groupBy('employee_id')
                    ->map(fn (Collection $items) => $items->groupBy(fn (OvertimeRequest $request) => optional($request->overtime_date)->format('Y-m-d')));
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

                foreach ($employeeChunk as $employee) {
                    $employeeLogs = $logsByEmployee->get($employee->id) ?? collect();
                    $employeeOvertimeRequests = $overtimeRequestsByEmployee->get($employee->id) ?? collect();
                    $employeeLeaves = $leaveRequestsByEmployee->get($employee->id) ?? collect();
                    $employeeAssignments = $assignmentsByEmployee->get($employee->id, collect());
                    $calculation = $this->dtrCalculationService->calculateEmployeeRange(
                        employee: $employee,
                        startDate: $startDate,
                        endDate: $endDate,
                        logsByDate: $employeeLogs,
                        overtimeRequestsByDate: $employeeOvertimeRequests,
                        leaveRequests: $employeeLeaves,
                        assignments: $employeeAssignments,
                        calendarDaysByDate: $calendarDaysByDate,
                    );

                    $employees[] = [
                        'employee' => [
                            ...$this->serializeEmployeeOption($employee),
                            'employment_status' => $employee->employment_status,
                        ],
                        'rows' => array_values($calculation['rows']),
                        'summary' => $calculation['summary'],
                    ];

                    $validationIssues = [...$validationIssues, ...($calculation['validation_issues'] ?? [])];
                    $completedEmployees++;

                    if ($progressCallback) {
                        $progressCallback($completedEmployees, $totalEmployees);
                    }
                }

                unset(
                    $employeeChunk,
                    $attendanceLogs,
                    $overtimeRequests,
                    $leaveRequests,
                    $assignments,
                    $logsByEmployee,
                    $overtimeRequestsByEmployee,
                    $leaveRequestsByEmployee,
                    $assignmentsByEmployee,
                );
            });

        $report = [
            'generated_at' => now()->toIso8601String(),
            'period' => [
                'start_date' => $startDate->format('Y-m-d'),
                'end_date' => $endDate->format('Y-m-d'),
                'label' => sprintf('%s to %s', $startDate->format('M d, Y'), $endDate->format('M d, Y')),
                'day_count' => $startDate->diffInDays($endDate) + 1,
                'cutoff_key' => $this->cutoffKeyForPeriod($startDate, $endDate),
            ],
            'legend' => $this->legend(),
            'employees' => $employees,
        ];

        $report['validation_summary'] = [
            'has_issues' => ! empty($validationIssues),
            'issues' => array_values(array_unique($validationIssues)),
        ];

        return $report;
    }

    protected function visibleEmployeesQuery(User $user): Builder
    {
        $user->loadMissing('employee.user.roles', 'roles');
        $query = Employee::query()->with(['user.roles']);

        if ($user->isAdminLike() || $user->isTimekeeper()) {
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
        if ($user->isAdminLike() || $user->isTimekeeper()) {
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
                    'code' => 'SNWH',
                    'label' => 'Special Non-Working Holiday',
                    'description' => 'Calendar day marked as a special non-working holiday.',
                    'tone' => 'holiday-special',
                ],
                [
                    'code' => 'SWH',
                    'label' => 'Special Working Holiday',
                    'description' => 'Calendar day marked as a special working holiday.',
                    'tone' => 'holiday-working',
                ],
                [
                    'code' => 'RWD',
                    'label' => 'Regular Working Day',
                    'description' => 'Employee has a valid work schedule on a regular working day.',
                    'tone' => 'working-day',
                ],
                [
                    'code' => 'RD',
                    'label' => 'Rest Day',
                    'description' => 'Day without an active work schedule and treated as a rest day.',
                    'tone' => 'weekend',
                ],
                [
                    'code' => 'RH',
                    'label' => 'Regular Holiday',
                    'description' => 'Calendar day marked as a regular holiday.',
                    'tone' => 'holiday-regular',
                ],
                [
                    'code' => 'CH',
                    'label' => 'Company Holiday',
                    'description' => 'Custom non-working day configured in the company calendar.',
                    'tone' => 'company-holiday',
                ],
                [
                    'code' => 'CE',
                    'label' => 'Company Event',
                    'description' => 'Custom working day configured in the company calendar.',
                    'tone' => 'company-event',
                ],
                [
                    'code' => 'OT',
                    'label' => 'Approved Overtime',
                    'description' => 'Approved overtime minutes counted in the DTR.',
                    'tone' => 'overtime',
                ],
                [
                    'code' => 'LT',
                    'label' => 'Late',
                    'description' => 'Clocked in after the scheduled start time.',
                    'tone' => 'late',
                ],
                [
                    'code' => 'UT',
                    'label' => 'Undertime',
                    'description' => 'Clocked out earlier than the expected end of shift.',
                    'tone' => 'warning',
                ],
                [
                    'code' => 'NWS',
                    'label' => 'No Work Schedule',
                    'description' => 'Attendance exists for a day without an assigned work schedule.',
                    'tone' => 'secondary',
                ],
                [
                    'code' => 'ABS',
                    'label' => 'Absent',
                    'description' => 'Scheduled workday with no rendered attendance and no approved leave.',
                    'tone' => 'destructive',
                ],
                [
                    'code' => 'COR',
                    'label' => 'Needs Correction',
                    'description' => 'Attendance record has missing or invalid logs that need review.',
                    'tone' => 'warning',
                ],
                [
                    'code' => 'ML',
                    'label' => 'Multiple Logs',
                    'description' => 'More than one attendance log was consolidated for the day.',
                    'tone' => 'outline',
                ],
                [
                    'code' => 'XH',
                    'label' => 'OT Without Request',
                    'description' => 'Rendered beyond schedule but excluded from overtime totals because no approved OT exists.',
                    'tone' => 'secondary',
                ],
                [
                    'code' => 'HP',
                    'label' => 'Holiday Pay',
                    'description' => 'Holiday pay or holiday premium was computed for the day.',
                    'tone' => 'success',
                ],
                [
                    'code' => 'DP',
                    'label' => 'Double Pay',
                    'description' => 'Holiday computation used a double-pay equivalent multiplier.',
                    'tone' => 'success',
                ],
            ])
            ->values()
            ->all();
    }

    protected function attendanceTags(
        Employee $employee,
        ?AttendanceLog $log,
        ?LeaveRequest $leaveRequest,
        ?OvertimeRequest $overtimeRequest,
        ?array $schedule,
        CarbonImmutable $date,
        ?array $calendarDay = null,
    ): array
    {
        $items = [];
        $notes = [];
        $tone = 'default';
        $lateMinutes = null;
        $overtimeMinutes = null;
        $workedMinutes = null;
        $validationWarnings = [];
        $validationIssues = [];

        if ($calendarAnnotation = $this->resolveCalendarAnnotation($calendarDay, $schedule, $date)) {
            $items[] = $calendarAnnotation;
        }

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
            $notes[] = 'Please add work schedule first.';
            $validationWarnings[] = 'Please add work schedule first.';
            $validationIssues[] = sprintf(
                '%s (%s) - %s: Please add work schedule first.',
                $employee->full_name,
                $employee->employee_code,
                $date->format('M d, Y')
            );
            $tone = $tone === 'leave' ? $tone : 'secondary';
        }

        if (! $log || ! $schedule) {
            return [
                'items' => $items,
                'notes' => $notes,
                'tone' => $tone,
                'late_minutes' => $lateMinutes,
                'overtime_minutes' => $overtimeMinutes,
                'worked_minutes' => $workedMinutes,
                'validation_warnings' => $validationWarnings,
                'validation_issues' => $validationIssues,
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
        $overtimeMinutes = 0;

        if (($clockIn && ! $clockOut) || (! $clockIn && $clockOut)) {
            $notes[] = 'Please fix this first.';
            $validationWarnings[] = 'Please fix this first.';
            $validationIssues[] = sprintf(
                '%s (%s) - %s: Please fix this first.',
                $employee->full_name,
                $employee->employee_code,
                $date->format('M d, Y')
            );

            return [
                'items' => collect($items)->unique('code')->values()->all(),
                'notes' => array_values(array_unique($notes)),
                'tone' => $tone === 'leave' ? $tone : 'warning',
                'late_minutes' => $lateMinutes,
                'overtime_minutes' => $overtimeMinutes,
                'worked_minutes' => $workedMinutes,
                'validation_warnings' => $validationWarnings,
                'validation_issues' => $validationIssues,
            ];
        }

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

        if ($clockIn && $clockOut) {
            $effectiveStart = $clockIn->greaterThan($scheduledIn) ? $clockIn : $scheduledIn;
            $effectiveEnd = $clockOut->lessThan($scheduledOut) ? $clockOut : $scheduledOut;
            $workedMinutes = $effectiveEnd->greaterThan($effectiveStart)
                ? $effectiveStart->diffInMinutes($effectiveEnd)
                : null;
        }

        if ($workedMinutes > 0 && $workedMinutes <= (int) floor($scheduledMinutes / 2)) {
            $items[] = [
                'code' => 'HD',
                'label' => 'Half Day',
                'tone' => 'half-day',
            ];
            $notes[] = 'Worked half of the scheduled shift or less.';
            $tone = $tone === 'leave' ? $tone : 'half-day';
        }

        if ($clockIn && $clockOut && $clockOut->greaterThan($scheduledOut) && $overtimeRequest) {
            $approvedOvertimeMinutes = (int) round(((float) $overtimeRequest->requested_hours) * 60);
            $actualOvertimeMinutes = $scheduledOut->diffInMinutes($clockOut);
            $overtimeMinutes = min($approvedOvertimeMinutes, $actualOvertimeMinutes);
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
            'worked_minutes' => $workedMinutes,
            'validation_warnings' => $validationWarnings,
            'validation_issues' => $validationIssues,
        ];
    }

    protected function calendarDaysByDate(CarbonImmutable $startDate, CarbonImmutable $endDate): Collection
    {
        $years = collect(range((int) $startDate->year, (int) $endDate->year));

        return $years
            ->flatMap(function (int $year) {
                $calendar = $this->workCalendarService->getYearPayload($year);

                return collect($calendar['days'] ?? []);
            })
            ->keyBy(fn (array $day) => $day['date']);
    }

    protected function resolveCalendarAnnotation(
        ?array $calendarDay,
        ?array $schedule,
        CarbonImmutable $date,
    ): ?array {
        $holidayType = $calendarDay['holiday']['holiday_type'] ?? null;

        if ($holidayType === 'regular_holiday') {
            return [
                'code' => 'RH',
                'label' => 'Regular Holiday',
                'tone' => 'holiday-regular',
            ];
        }

        if ($holidayType === 'special_non_working_holiday') {
            return [
                'code' => 'SNWH',
                'label' => 'Special Non-Working Holiday',
                'tone' => 'holiday-special',
            ];
        }

        if ($holidayType === 'special_working_holiday') {
            return [
                'code' => 'SWH',
                'label' => 'Special Working Holiday',
                'tone' => 'holiday-working',
            ];
        }

        if ($holidayType === 'company_holiday') {
            return [
                'code' => 'CH',
                'label' => 'Company Holiday',
                'tone' => 'company-holiday',
            ];
        }

        if ($holidayType === 'company_event') {
            return [
                'code' => 'CE',
                'label' => 'Company Event',
                'tone' => 'company-event',
            ];
        }

        $isWeekend = $date->isWeekend();
        $isWorkingDay = (bool) ($calendarDay['is_working_day'] ?? $this->workCalendarService->defaultWorkingState($date));

        if ($isWeekend && $isWorkingDay) {
            return [
                'code' => 'CE',
                'label' => 'Company Events',
                'tone' => 'company-event',
            ];
        }

        if (! $isWeekend && ! $isWorkingDay) {
            return [
                'code' => 'CH',
                'label' => 'Company Holiday',
                'tone' => 'company-holiday',
            ];
        }

        if ($schedule) {
            return [
                'code' => 'RWD',
                'label' => 'Regular Working Day',
                'tone' => 'working-day',
            ];
        }

        if ($isWeekend) {
            return [
                'code' => 'WE',
                'label' => 'Weekend',
                'tone' => 'weekend',
            ];
        }

        return null;
    }

    protected function defaultEquivalentWorkedMinutes(array $items): ?int
    {
        $codes = collect($items)
            ->map(fn (array $item) => strtoupper((string) ($item['code'] ?? '')))
            ->filter()
            ->values();

        if ($codes->intersect(['RH', 'CH', 'SNWH'])->isNotEmpty()) {
            return 8 * 60;
        }

        return null;
    }

    protected function canSelectEmployees(User $user): bool
    {
        return $user->isSupervisor() || $user->isManager() || $user->isAdminLike() || $user->isTimekeeper();
    }

    protected function resolveCutoffPeriods(CarbonImmutable $startDate, CarbonImmutable $endDate): array
    {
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

        $periods = [];
        $cursor = $startDate->startOfMonth();
        $seen = [];

        while ($cursor->lessThanOrEqualTo($endDate)) {
            $firstHalfStart = $cursor->startOfMonth();
            $firstHalfEnd = $cursor->startOfMonth()->addDays(14);
            $secondHalfStart = $cursor->startOfMonth()->addDays(15);
            $secondHalfEnd = $cursor->endOfMonth();

            foreach ([
                ['start' => $firstHalfStart, 'end' => $firstHalfEnd],
                ['start' => $secondHalfStart, 'end' => $secondHalfEnd],
            ] as $period) {
                if ($period['end']->lt($startDate) || $period['start']->gt($endDate)) {
                    continue;
                }

                $start = $period['start']->format('Y-m-d');
                $end = $period['end']->format('Y-m-d');
                $key = "{$start}:{$end}";

                if (isset($seen[$key])) {
                    continue;
                }

                $seen[$key] = true;
                $periods[] = [
                    'start_date' => $start,
                    'end_date' => $end,
                ];
            }

            $cursor = $cursor->addMonth()->startOfMonth();
        }

        return $periods;
    }

    protected function cutoffKeyForPeriod(CarbonImmutable $startDate, CarbonImmutable $endDate): string
    {
        if ($startDate->day === 1 && $endDate->day === 15) {
            return 'first_half';
        }

        if ($startDate->day === 16 && $endDate->isSameDay($endDate->endOfMonth())) {
            return 'second_half';
        }

        return 'custom';
    }
}
