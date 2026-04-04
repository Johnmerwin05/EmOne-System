<?php

namespace App\Services;

use App\Models\Employee;
use App\Models\EmployeeSchedule;
use App\Models\ScheduleAssignment;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpException;

class ScheduleAssignmentService
{
    public function __construct(protected WorkCalendarService $workCalendarService) {}

    public function managementPayload(int $year, User $user): array
    {
        $assignments = ScheduleAssignment::query()
            ->with(['schedule', 'employees', 'assignedBy'])
            ->whereDate('start_date', '<=', sprintf('%d-12-31', $year))
            ->whereDate('end_date', '>=', sprintf('%d-01-01', $year))
            ->latest('start_date')
            ->get();

        $employees = Employee::query()
            ->orderBy('first_name')
            ->orderBy('last_name')
            ->get();

        return [
            'data' => $assignments->map(fn (ScheduleAssignment $assignment) => $this->serializeAssignment($assignment))->all(),
            'filters' => [
                'year' => $year,
            ],
            'options' => [
                'employees' => $employees->map(fn (Employee $employee) => [
                    'id' => $employee->id,
                    'employee_code' => $employee->employee_code,
                    'full_name' => $employee->full_name,
                    'department' => $employee->department,
                    'section' => $employee->section,
                    'position' => $employee->position,
                ])->all(),
                'permissions' => [
                    'can_manage_calendar' => $user->canManageWorkCalendar(),
                    'can_assign_schedules' => $user->canAssignWorkSchedules(),
                ],
            ],
        ];
    }

    public function createAssignment(array $attributes, User $user): array
    {
        $employeeIds = collect($attributes['employee_ids'])->map(fn ($id) => (int) $id)->unique()->values();
        $workingDays = collect($attributes['working_days'])->map(fn ($day) => (int) $day)->unique()->sort()->values();
        $startDate = CarbonImmutable::parse($attributes['start_date'])->startOfDay();
        $endDate = CarbonImmutable::parse($attributes['end_date'])->startOfDay();

        $employees = Employee::query()
            ->whereIn('id', $employeeIds)
            ->orderBy('first_name')
            ->orderBy('last_name')
            ->get();

        if ($employees->count() !== $employeeIds->count()) {
            throw ValidationException::withMessages([
                'employee_ids' => ['One or more selected employees no longer exist.'],
            ]);
        }

        $this->assertNoConflicts($employees, $startDate, $endDate, $workingDays);

        /** @var ScheduleAssignment $assignment */
        $assignment = DB::transaction(function () use ($attributes, $user, $employees, $workingDays) {
            $schedule = EmployeeSchedule::query()->firstOrCreate(
                [
                    'name' => $attributes['schedule_name'],
                    'time_in' => $attributes['time_in'],
                    'time_out' => $attributes['time_out'],
                    'notes' => $attributes['notes'] ?? null,
                ],
                [
                    'created_by_user_id' => $user->id,
                ],
            );

            $assignment = ScheduleAssignment::query()->create([
                'employee_schedule_id' => $schedule->id,
                'assigned_by_user_id' => $user->id,
                'start_date' => $attributes['start_date'],
                'end_date' => $attributes['end_date'],
                'working_days' => $workingDays->all(),
                'notes' => $attributes['notes'] ?? null,
            ]);

            $assignment->employees()->sync($employees->pluck('id')->all());

            return $assignment->load(['schedule', 'employees', 'assignedBy']);
        });

        return $this->serializeAssignment($assignment);
    }

    public function updateAssignment(ScheduleAssignment $assignment, array $attributes, User $user): array
    {
        $employeeIds = collect($attributes['employee_ids'])->map(fn ($id) => (int) $id)->unique()->values();
        $workingDays = collect($attributes['working_days'])->map(fn ($day) => (int) $day)->unique()->sort()->values();
        $startDate = CarbonImmutable::parse($attributes['start_date'])->startOfDay();
        $endDate = CarbonImmutable::parse($attributes['end_date'])->startOfDay();

        $employees = Employee::query()
            ->whereIn('id', $employeeIds)
            ->orderBy('first_name')
            ->orderBy('last_name')
            ->get();

        if ($employees->count() !== $employeeIds->count()) {
            throw ValidationException::withMessages([
                'employee_ids' => ['One or more selected employees no longer exist.'],
            ]);
        }

        $this->assertNoConflicts($employees, $startDate, $endDate, $workingDays, $assignment->id);

        /** @var ScheduleAssignment $updatedAssignment */
        $updatedAssignment = DB::transaction(function () use ($assignment, $attributes, $user, $employees, $workingDays) {
            $schedule = EmployeeSchedule::query()->firstOrCreate(
                [
                    'name' => $attributes['schedule_name'],
                    'time_in' => $attributes['time_in'],
                    'time_out' => $attributes['time_out'],
                    'notes' => $attributes['notes'] ?? null,
                ],
                [
                    'created_by_user_id' => $user->id,
                ],
            );

            $assignment->update([
                'employee_schedule_id' => $schedule->id,
                'start_date' => $attributes['start_date'],
                'end_date' => $attributes['end_date'],
                'working_days' => $workingDays->all(),
                'notes' => $attributes['notes'] ?? null,
            ]);

            $assignment->employees()->sync($employees->pluck('id')->all());

            return $assignment->load(['schedule', 'employees', 'assignedBy']);
        });

        return $this->serializeAssignment($updatedAssignment);
    }

    public function deleteAssignment(ScheduleAssignment $assignment): void
    {
        $assignment->delete();
    }

    public function portalPayload(int $year, User $user): array
    {
        $calendar = $this->workCalendarService->ensureYear($year);
        $employee = $user->employee;
        $assignments = collect();

        if ($employee) {
            $assignments = ScheduleAssignment::query()
                ->with(['schedule', 'employees', 'assignedBy'])
                ->whereHas('employees', fn ($query) => $query->whereKey($employee->id))
                ->whereDate('start_date', '<=', sprintf('%d-12-31', $year))
                ->whereDate('end_date', '>=', sprintf('%d-01-01', $year))
                ->orderBy('start_date')
                ->get();
        }

        $serializedCalendar = $this->workCalendarService->serializeCalendar($calendar);
        $enrichedDays = collect($serializedCalendar['days'])->map(function (array $day) use ($employee, $assignments) {
            $day['employee_schedule'] = $employee
                ? $this->resolveAssignmentForDate($assignments, CarbonImmutable::parse($day['date']), $employee)
                : null;

            return $day;
        })->all();

        return [
            'year' => $year,
            'employee' => $employee ? [
                'id' => $employee->id,
                'employee_code' => $employee->employee_code,
                'full_name' => $employee->full_name,
                'department' => $employee->department,
                'section' => $employee->section,
                'position' => $employee->position,
            ] : null,
            'calendar' => [
                ...$serializedCalendar,
                'days' => $enrichedDays,
            ],
            'assignments' => $assignments->map(fn (ScheduleAssignment $assignment) => $this->serializeAssignment($assignment))->all(),
            'summary' => [
                'assigned_days' => collect($enrichedDays)->filter(fn (array $day) => $day['employee_schedule'] !== null)->count(),
                'holiday_days' => collect($serializedCalendar['holidays'])->count(),
                'company_working_days' => collect($serializedCalendar['days'])->where('is_working_day', true)->count(),
            ],
        ];
    }

    public function userHasValidScheduleForDate(User $user, CarbonImmutable $date): bool
    {
        if (! $user->employee_id) {
            return false;
        }

        $assignments = ScheduleAssignment::query()
            ->with('schedule')
            ->whereHas('employees', fn ($query) => $query->whereKey($user->employee_id))
            ->whereDate('start_date', '<=', $date->format('Y-m-d'))
            ->whereDate('end_date', '>=', $date->format('Y-m-d'))
            ->get();

        return $this->resolveAssignmentForDate($assignments, $date, $user->employee) !== null;
    }

    public function assertUserHasValidScheduleForDate(User $user, CarbonImmutable $date): void
    {
        if (! $this->userHasValidScheduleForDate($user, $date)) {
            throw new HttpException(422, 'You do not have an assigned work schedule for today.');
        }
    }

    public function resolveAssignmentForDate(Collection $assignments, CarbonImmutable $date, ?Employee $employee = null): ?array
    {
        if (! $employee) {
            return null;
        }

        /** @var ScheduleAssignment|null $assignment */
        $assignment = $assignments->first(function (ScheduleAssignment $candidate) use ($date, $employee) {
            $days = collect($candidate->working_days)->map(fn ($value) => (int) $value)->all();

            return $candidate->employees->contains('id', $employee->id)
                && $candidate->start_date->format('Y-m-d') <= $date->format('Y-m-d')
                && $candidate->end_date->format('Y-m-d') >= $date->format('Y-m-d')
                && in_array((int) $date->dayOfWeekIso, $days, true);
        });

        if (! $assignment) {
            return null;
        }

        return [
            'assignment_id' => $assignment->id,
            'schedule_id' => $assignment->schedule->id,
            'name' => $assignment->schedule->name,
            'time_in' => substr((string) $assignment->schedule->time_in, 0, 5),
            'time_out' => substr((string) $assignment->schedule->time_out, 0, 5),
            'notes' => $assignment->notes,
        ];
    }

    public function serializeAssignment(ScheduleAssignment $assignment): array
    {
        return [
            'id' => $assignment->id,
            'start_date' => $assignment->start_date->format('Y-m-d'),
            'end_date' => $assignment->end_date->format('Y-m-d'),
            'working_days' => collect($assignment->working_days)->map(fn ($day) => (int) $day)->values()->all(),
            'notes' => $assignment->notes,
            'schedule' => [
                'id' => $assignment->schedule->id,
                'name' => $assignment->schedule->name,
                'time_in' => substr((string) $assignment->schedule->time_in, 0, 5),
                'time_out' => substr((string) $assignment->schedule->time_out, 0, 5),
                'notes' => $assignment->schedule->notes,
            ],
            'employees' => $assignment->employees
                ->sortBy(fn (Employee $employee) => $employee->full_name)
                ->values()
                ->map(fn (Employee $employee) => [
                    'id' => $employee->id,
                    'employee_code' => $employee->employee_code,
                    'full_name' => $employee->full_name,
                    'department' => $employee->department,
                    'section' => $employee->section,
                    'position' => $employee->position,
                ])->all(),
            'assigned_by' => $assignment->assignedBy ? [
                'id' => $assignment->assignedBy->id,
                'name' => $assignment->assignedBy->name,
            ] : null,
        ];
    }

    protected function assertNoConflicts(
        Collection $employees,
        CarbonImmutable $startDate,
        CarbonImmutable $endDate,
        Collection $workingDays,
        ?int $ignoreAssignmentId = null,
    ): void
    {
        $conflicts = [];

        foreach ($employees as $employee) {
            $overlappingAssignments = ScheduleAssignment::query()
                ->with(['employees', 'schedule'])
                ->whereHas('employees', fn ($query) => $query->whereKey($employee->id))
                ->whereDate('start_date', '<=', $endDate->format('Y-m-d'))
                ->whereDate('end_date', '>=', $startDate->format('Y-m-d'))
                ->when($ignoreAssignmentId, fn ($query) => $query->whereKeyNot($ignoreAssignmentId))
                ->get();

            foreach ($overlappingAssignments as $assignment) {
                $overlappingWorkingDays = collect($assignment->working_days)
                    ->map(fn ($day) => (int) $day)
                    ->intersect($workingDays);

                if ($overlappingWorkingDays->isNotEmpty()) {
                    $conflicts[] = $employee->full_name;
                    break;
                }
            }
        }

        if ($conflicts !== []) {
            throw ValidationException::withMessages([
                'employee_ids' => [
                    sprintf(
                        'Conflicting schedule assignments already exist for: %s.',
                        collect($conflicts)->unique()->implode(', '),
                    ),
                ],
            ]);
        }
    }
}
