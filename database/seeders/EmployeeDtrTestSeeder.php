<?php

namespace Database\Seeders;

use App\Models\AttendanceLog;
use App\Models\Department;
use App\Models\Employee;
use App\Models\EmployeeSchedule;
use App\Models\GeneratedDtrReport;
use App\Models\GeneratedDtrReportRecipient;
use App\Models\Holiday;
use App\Models\LeaveRequest;
use App\Models\LeaveType;
use App\Models\OvertimeRequest;
use App\Models\Position;
use App\Models\ScheduleAssignment;
use App\Models\Section;
use App\Models\User;
use App\Models\WorkCalendarDay;
use App\Services\AttendanceReportService;
use App\Services\WorkCalendarService;
use Carbon\CarbonImmutable;
use Carbon\CarbonPeriod;
use Illuminate\Database\Seeder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class EmployeeDtrTestSeeder extends Seeder
{
    protected const YEAR = 2026;

    protected const START_DATE = '2026-03-01';

    protected const END_DATE = '2026-03-15';

    protected const TIMEZONE = 'UTC';

    protected const DIVISION = 'DTR QA';

    protected const SECTION = 'March Cutoff';

    protected const POSITION = 'Attendance Scenario Analyst';

    protected const BATCH_NAME = 'DTR Scenario Seed - March 01-15 2026';

    /**
     * Explicit DTR scenario coverage seeded by this class:
     * - normal_workday
     * - late
     * - undertime
     * - late_undertime
     * - approved_overtime
     * - extra_hours_without_ot
     * - missing_clock_in
     * - missing_clock_out
     * - no_schedule_with_logs
     * - no_schedule_without_logs
     * - absent_with_schedule
     * - multiple_logs
     * - holiday_work
     * - whole_day_leave
     * - partial_leave
     * - rest_day_with_approved_ot
     * - cross_midnight_night_shift
     * - invalid_log_sequence
     *
     * Note:
     * The current schema does not contain a dedicated manual-correction /
     * attendance-adjustment flag or audit field, so a distinct "manual
     * correction" scenario is not stored as a separately-identifiable record.
     */
    public function run(): void
    {
        $this->call([
            DepartmentSectionSeeder::class,
            PositionSeeder::class,
            LeaveTypeSeeder::class,
            AdminUserSeeder::class,
        ]);

        $employees = DB::transaction(function () {
            $this->ensureScenarioOrgStructure();
            $this->seedCalendarScenarios();

            $employees = $this->seedScenarioEmployees();
            $this->purgeExistingScenarioData($employees);

            $schedules = $this->seedSchedules();
            $this->seedAssignments($employees, $schedules);
            $this->seedAttendanceScenarios($employees);
            $this->seedLeaveScenarios($employees);
            $this->seedOvertimeScenarios($employees);

            return $employees;
        });

        $this->generateStoredScenarioReport($employees);
    }

    protected function ensureScenarioOrgStructure(): void
    {
        $department = Department::query()->updateOrCreate(
            ['department_name' => self::DIVISION],
            ['department_code' => 'DEPT-DTR-QA'],
        );

        $section = Section::query()->updateOrCreate(
            ['section_name' => self::SECTION],
            [
                'department_id' => $department->id,
                'section_code' => 'SEC-DTR-MAR',
            ],
        );

        Position::query()->updateOrCreate(
            [
                'department_id' => $department->id,
                'section_id' => $section->id,
                'position_name' => self::POSITION,
            ],
            [
                'position_code' => 'POS-DTR-QA',
            ],
        );
    }

    protected function seedCalendarScenarios(): void
    {
        /** @var WorkCalendarService $calendarService */
        $calendarService = app(WorkCalendarService::class);
        $calendar = $calendarService->ensureYear(self::YEAR);

        foreach (CarbonPeriod::create(self::START_DATE, self::END_DATE) as $date) {
            $date = CarbonImmutable::parse($date);

            WorkCalendarDay::query()->updateOrCreate(
                [
                    'work_calendar_id' => $calendar->id,
                    'date' => $date->format('Y-m-d'),
                ],
                [
                    'is_working_day' => ! $date->isWeekend(),
                ],
            );
        }

        $this->upsertHoliday($calendar->id, '2026-03-05', 'Foundation Day', 'regular_holiday', 'Regular holiday work test date.');
        $this->upsertHoliday($calendar->id, '2026-03-11', 'People Power Commemoration', 'special_non_working_holiday', 'Special non-working holiday test date.');
        $this->upsertHoliday($calendar->id, '2026-03-12', 'Inventory Support Day', 'special_working_holiday', 'Special working holiday test date.');

        // Company holiday: non-working day without an actual holiday record.
        Holiday::query()
            ->where('work_calendar_id', $calendar->id)
            ->whereDate('date', '2026-03-10')
            ->delete();
        WorkCalendarDay::query()
            ->where('work_calendar_id', $calendar->id)
            ->whereDate('date', '2026-03-10')
            ->update(['is_working_day' => false]);

        // Company event: weekend explicitly set to working without an actual holiday record.
        Holiday::query()
            ->where('work_calendar_id', $calendar->id)
            ->whereDate('date', '2026-03-14')
            ->delete();
        WorkCalendarDay::query()
            ->where('work_calendar_id', $calendar->id)
            ->whereDate('date', '2026-03-14')
            ->update(['is_working_day' => true]);
    }

    protected function upsertHoliday(
        int $workCalendarId,
        string $date,
        string $name,
        string $holidayType,
        string $description,
    ): void {
        Holiday::query()->updateOrCreate(
            [
                'work_calendar_id' => $workCalendarId,
                'date' => $date,
            ],
            [
                'name' => $name,
                'holiday_type' => $holidayType,
                'description' => $description,
            ],
        );

        WorkCalendarDay::query()
            ->where('work_calendar_id', $workCalendarId)
            ->whereDate('date', $date)
            ->update([
                'is_working_day' => $holidayType === 'special_working_holiday',
            ]);
    }

    protected function seedScenarioEmployees(): Collection
    {
        return collect($this->scenarioDefinitions())
            ->mapWithKeys(function (array $definition, string $key) {
                $employee = Employee::query()->updateOrCreate(
                    ['employee_code' => $definition['employee_code']],
                    [
                        'first_name' => $definition['first_name'],
                        'middle_name' => null,
                        'last_name' => $definition['last_name'],
                        'email' => $definition['email'],
                        'phone' => $definition['phone'],
                        'department' => self::DIVISION,
                        'section' => self::SECTION,
                        'position' => self::POSITION,
                        'employment_status' => 'regular',
                        'hire_date' => '2025-01-02',
                        'salary' => 28000,
                        'address' => 'DTR QA Floor, EmOne System',
                        'notes' => $definition['scenario_label'],
                    ],
                );

                $user = User::query()->updateOrCreate(
                    ['email' => $definition['user_email']],
                    [
                        'name' => $employee->full_name,
                        'username' => $definition['username'],
                        'password' => Hash::make('password'),
                        'employee_id' => $employee->id,
                        'email_verified_at' => now(),
                    ],
                );

                $user->employee_id = $employee->id;
                $user->save();
                $user->syncRoles(['Staff']);

                return [$key => $employee->fresh('user')];
            });
    }

    protected function scenarioDefinitions(): array
    {
        return [
            'normal' => ['employee_code' => 'DTR-0001', 'first_name' => 'Normal', 'last_name' => 'Employee', 'scenario_label' => 'Normal workday scenario', 'username' => 'dtr.normal', 'user_email' => 'dtr.normal@example.com', 'email' => 'normal.employee@dtr.test', 'phone' => '09170000001'],
            'late' => ['employee_code' => 'DTR-0002', 'first_name' => 'Late', 'last_name' => 'Employee', 'scenario_label' => 'Late arrival scenario', 'username' => 'dtr.late', 'user_email' => 'dtr.late@example.com', 'email' => 'late.employee@dtr.test', 'phone' => '09170000002'],
            'undertime' => ['employee_code' => 'DTR-0003', 'first_name' => 'Undertime', 'last_name' => 'Employee', 'scenario_label' => 'Undertime scenario', 'username' => 'dtr.undertime', 'user_email' => 'dtr.undertime@example.com', 'email' => 'undertime.employee@dtr.test', 'phone' => '09170000003'],
            'late_undertime' => ['employee_code' => 'DTR-0004', 'first_name' => 'LateUndertime', 'last_name' => 'Employee', 'scenario_label' => 'Late and undertime scenario', 'username' => 'dtr.lateut', 'user_email' => 'dtr.lateut@example.com', 'email' => 'late.undertime.employee@dtr.test', 'phone' => '09170000004'],
            'approved_ot' => ['employee_code' => 'DTR-0005', 'first_name' => 'ApprovedOT', 'last_name' => 'Employee', 'scenario_label' => 'Approved overtime scenario', 'username' => 'dtr.approvedot', 'user_email' => 'dtr.approvedot@example.com', 'email' => 'approved.ot.employee@dtr.test', 'phone' => '09170000005'],
            'extra_hours' => ['employee_code' => 'DTR-0006', 'first_name' => 'ExtraHours', 'last_name' => 'Employee', 'scenario_label' => 'OT Without Request scenario', 'username' => 'dtr.extrahours', 'user_email' => 'dtr.extrahours@example.com', 'email' => 'extra.hours.employee@dtr.test', 'phone' => '09170000006'],
            'missing_in' => ['employee_code' => 'DTR-0007', 'first_name' => 'MissingIn', 'last_name' => 'Employee', 'scenario_label' => 'Missing clock-in scenario', 'username' => 'dtr.missingin', 'user_email' => 'dtr.missingin@example.com', 'email' => 'missing.in.employee@dtr.test', 'phone' => '09170000007'],
            'missing_out' => ['employee_code' => 'DTR-0008', 'first_name' => 'MissingOut', 'last_name' => 'Employee', 'scenario_label' => 'Missing clock-out scenario', 'username' => 'dtr.missingout', 'user_email' => 'dtr.missingout@example.com', 'email' => 'missing.out.employee@dtr.test', 'phone' => '09170000008'],
            'no_schedule_logs' => ['employee_code' => 'DTR-0009', 'first_name' => 'NoScheduleLogs', 'last_name' => 'Employee', 'scenario_label' => 'No schedule with logs scenario', 'username' => 'dtr.noschedulelogs', 'user_email' => 'dtr.noschedulelogs@example.com', 'email' => 'no.schedule.logs.employee@dtr.test', 'phone' => '09170000009'],
            'no_schedule_empty' => ['employee_code' => 'DTR-0010', 'first_name' => 'NoScheduleEmpty', 'last_name' => 'Employee', 'scenario_label' => 'No schedule and no logs scenario', 'username' => 'dtr.noscheduleempty', 'user_email' => 'dtr.noscheduleempty@example.com', 'email' => 'no.schedule.empty.employee@dtr.test', 'phone' => '09170000010'],
            'absent' => ['employee_code' => 'DTR-0011', 'first_name' => 'Absent', 'last_name' => 'Employee', 'scenario_label' => 'Absent with schedule scenario', 'username' => 'dtr.absent', 'user_email' => 'dtr.absent@example.com', 'email' => 'absent.employee@dtr.test', 'phone' => '09170000011'],
            'multiple_logs' => ['employee_code' => 'DTR-0012', 'first_name' => 'MultipleLogs', 'last_name' => 'Employee', 'scenario_label' => 'Multiple logs scenario', 'username' => 'dtr.multilogs', 'user_email' => 'dtr.multilogs@example.com', 'email' => 'multiple.logs.employee@dtr.test', 'phone' => '09170000012'],
            'leave_whole_day' => ['employee_code' => 'DTR-0013', 'first_name' => 'LeaveWholeDay', 'last_name' => 'Employee', 'scenario_label' => 'Whole-day approved leave scenario', 'username' => 'dtr.leavewholeday', 'user_email' => 'dtr.leavewholeday@example.com', 'email' => 'leave.whole.day.employee@dtr.test', 'phone' => '09170000013'],
            'leave_partial' => ['employee_code' => 'DTR-0014', 'first_name' => 'LeavePartial', 'last_name' => 'Employee', 'scenario_label' => 'Partial leave with attendance scenario', 'username' => 'dtr.leavepartial', 'user_email' => 'dtr.leavepartial@example.com', 'email' => 'leave.partial.employee@dtr.test', 'phone' => '09170000014'],
            'rest_day_ot' => ['employee_code' => 'DTR-0015', 'first_name' => 'RestDayOT', 'last_name' => 'Employee', 'scenario_label' => 'Rest day work with approved overtime scenario', 'username' => 'dtr.restdayot', 'user_email' => 'dtr.restdayot@example.com', 'email' => 'rest.day.ot.employee@dtr.test', 'phone' => '09170000015'],
            'night_shift' => ['employee_code' => 'DTR-0016', 'first_name' => 'NightShift', 'last_name' => 'Employee', 'scenario_label' => 'Cross-midnight night shift scenario', 'username' => 'dtr.nightshift', 'user_email' => 'dtr.nightshift@example.com', 'email' => 'night.shift.employee@dtr.test', 'phone' => '09170000016'],
            'invalid_logs' => ['employee_code' => 'DTR-0017', 'first_name' => 'InvalidLogs', 'last_name' => 'Employee', 'scenario_label' => 'Invalid log order scenario', 'username' => 'dtr.invalidlogs', 'user_email' => 'dtr.invalidlogs@example.com', 'email' => 'invalid.logs.employee@dtr.test', 'phone' => '09170000017'],
            'holiday_work' => ['employee_code' => 'DTR-0018', 'first_name' => 'HolidayWork', 'last_name' => 'Employee', 'scenario_label' => 'Holiday work scenarios', 'username' => 'dtr.holidaywork', 'user_email' => 'dtr.holidaywork@example.com', 'email' => 'holiday.work.employee@dtr.test', 'phone' => '09170000018'],
        ];
    }

    protected function purgeExistingScenarioData(Collection $employees): void
    {
        $employeeIds = $employees->pluck('id')->all();
        $userIds = $employees->map(fn (Employee $employee) => $employee->user?->id)->filter()->values()->all();

        AttendanceLog::query()
            ->whereIn('employee_id', $employeeIds)
            ->whereBetween('attendance_date', [self::START_DATE, self::END_DATE])
            ->delete();

        LeaveRequest::query()
            ->whereIn('employee_id', $employeeIds)
            ->whereDate('start_date', '<=', self::END_DATE)
            ->whereDate('end_date', '>=', self::START_DATE)
            ->delete();

        OvertimeRequest::query()
            ->whereIn('employee_id', $employeeIds)
            ->whereBetween('overtime_date', [self::START_DATE, self::END_DATE])
            ->delete();

        $assignments = ScheduleAssignment::query()
            ->whereHas('employees', fn ($query) => $query->whereIn('employees.id', $employeeIds))
            ->get();

        foreach ($assignments as $assignment) {
            $assignment->employees()->detach($employeeIds);

            if (! $assignment->employees()->exists()) {
                $assignment->delete();
            }
        }

        EmployeeSchedule::query()
            ->where('name', 'like', 'DTR Test%')
            ->whereDoesntHave('assignments')
            ->delete();

        if ($userIds !== []) {
            GeneratedDtrReport::query()
                ->where('batch_name', self::BATCH_NAME)
                ->delete();
        }
    }

    protected function seedSchedules(): array
    {
        return [
            'day_shift' => EmployeeSchedule::query()->updateOrCreate(
                ['name' => 'DTR Test Day Shift'],
                [
                    'time_in' => '08:00:00',
                    'time_out' => '17:00:00',
                    'notes' => json_encode([
                        'grace_period_minutes' => 5,
                        'unpaid_break_minutes' => 60,
                    ]),
                ],
            ),
            'night_shift' => EmployeeSchedule::query()->updateOrCreate(
                ['name' => 'DTR Test Night Shift'],
                [
                    'time_in' => '22:00:00',
                    'time_out' => '06:00:00',
                    'notes' => json_encode([
                        'grace_period_minutes' => 5,
                        'unpaid_break_minutes' => 60,
                    ]),
                ],
            ),
        ];
    }

    protected function seedAssignments(Collection $employees, array $schedules): void
    {
        $weekdayWorkers = [
            'normal',
            'late',
            'undertime',
            'late_undertime',
            'approved_ot',
            'extra_hours',
            'missing_in',
            'missing_out',
            'absent',
            'multiple_logs',
            'leave_whole_day',
            'leave_partial',
            'rest_day_ot',
            'invalid_logs',
            'holiday_work',
        ];

        foreach ($weekdayWorkers as $key) {
            $this->assignSchedule($employees->get($key), $schedules['day_shift']);
        }

        $this->assignSchedule($employees->get('night_shift'), $schedules['night_shift']);
    }

    protected function assignSchedule(Employee $employee, EmployeeSchedule $schedule): void
    {
        $assignment = ScheduleAssignment::query()->create([
            'employee_schedule_id' => $schedule->id,
            'start_date' => self::START_DATE,
            'end_date' => self::END_DATE,
            'working_days' => [1, 2, 3, 4, 5],
            'notes' => 'DTR test assignment',
        ]);

        $assignment->employees()->sync([$employee->id]);
    }

    protected function seedAttendanceScenarios(Collection $employees): void
    {
        foreach (['2026-03-02', '2026-03-03', '2026-03-04', '2026-03-06', '2026-03-09', '2026-03-12', '2026-03-13'] as $date) {
            $this->createLog($employees->get('normal'), $date, "{$date} 08:00:00", "{$date} 17:00:00");
            $this->createLog($employees->get('late'), $date, "{$date} 08:20:00", "{$date} 17:00:00");
            $this->createLog($employees->get('undertime'), $date, "{$date} 08:00:00", "{$date} 16:20:00");
            $this->createLog($employees->get('late_undertime'), $date, "{$date} 08:25:00", "{$date} 16:10:00");
        }

        // Approved overtime, including holiday and special working holiday work.
        $this->createLog($employees->get('approved_ot'), '2026-03-02', '2026-03-02 08:00:00', '2026-03-02 19:00:00');
        $this->createLog($employees->get('approved_ot'), '2026-03-05', '2026-03-05 08:00:00', '2026-03-05 18:30:00');
        $this->createLog($employees->get('approved_ot'), '2026-03-12', '2026-03-12 08:00:00', '2026-03-12 20:00:00');

        // Worked beyond schedule without approved overtime.
        $this->createLog($employees->get('extra_hours'), '2026-03-03', '2026-03-03 08:00:00', '2026-03-03 18:30:00');
        $this->createLog($employees->get('extra_hours'), '2026-03-11', '2026-03-11 08:10:00', '2026-03-11 18:00:00');

        // Missing logs requiring correction.
        $this->createLog($employees->get('missing_in'), '2026-03-04', null, '2026-03-04 17:05:00');
        $this->createLog($employees->get('missing_in'), '2026-03-13', null, '2026-03-13 17:00:00');
        $this->createLog($employees->get('missing_out'), '2026-03-06', '2026-03-06 08:02:00', null);
        $this->createLog($employees->get('missing_out'), '2026-03-09', '2026-03-09 08:00:00', null);

        // Logs without any assigned schedule.
        $this->createLog($employees->get('no_schedule_logs'), '2026-03-02', '2026-03-02 08:05:00', '2026-03-02 17:10:00');
        $this->createLog($employees->get('no_schedule_logs'), '2026-03-12', '2026-03-12 08:00:00', '2026-03-12 17:00:00');

        // Multiple logs in one day to test consolidation.
        $this->createLog($employees->get('multiple_logs'), '2026-03-02', '2026-03-02 08:00:00', '2026-03-02 12:00:00');
        $this->createLog($employees->get('multiple_logs'), '2026-03-02', '2026-03-02 13:00:00', '2026-03-02 17:00:00');
        $this->createLog($employees->get('multiple_logs'), '2026-03-13', '2026-03-13 08:00:00', '2026-03-13 12:00:00');
        $this->createLog($employees->get('multiple_logs'), '2026-03-13', '2026-03-13 12:30:00', '2026-03-13 14:00:00');
        $this->createLog($employees->get('multiple_logs'), '2026-03-13', '2026-03-13 14:15:00', '2026-03-13 17:00:00');

        // Partial leave employee still renders time.
        $this->createLog($employees->get('leave_partial'), '2026-03-04', '2026-03-04 13:00:00', '2026-03-04 17:00:00');
        $this->createLog($employees->get('leave_partial'), '2026-03-06', '2026-03-06 08:00:00', '2026-03-06 12:00:00');

        // Rest day work with approved OT.
        $this->createLog($employees->get('rest_day_ot'), '2026-03-07', '2026-03-07 09:00:00', '2026-03-07 13:00:00');
        $this->createLog($employees->get('rest_day_ot'), '2026-03-15', '2026-03-15 10:00:00', '2026-03-15 14:00:00');

        // Night shift crossing midnight.
        $this->createLog($employees->get('night_shift'), '2026-03-02', '2026-03-02 22:00:00', '2026-03-03 06:00:00');
        $this->createLog($employees->get('night_shift'), '2026-03-03', '2026-03-03 22:10:00', '2026-03-04 06:05:00');
        $this->createLog($employees->get('night_shift'), '2026-03-13', '2026-03-13 22:00:00', '2026-03-14 06:00:00');

        // Invalid log sequence to exercise validation warnings.
        $this->createLog($employees->get('invalid_logs'), '2026-03-13', '2026-03-13 17:30:00', '2026-03-13 08:00:00', workedMinutes: null);

        // Holiday work coverage: regular holiday, special non-working holiday, special working holiday.
        $this->createLog($employees->get('holiday_work'), '2026-03-05', '2026-03-05 08:00:00', '2026-03-05 17:00:00');
        $this->createLog($employees->get('holiday_work'), '2026-03-11', '2026-03-11 08:00:00', '2026-03-11 17:00:00');
        $this->createLog($employees->get('holiday_work'), '2026-03-12', '2026-03-12 08:00:00', '2026-03-12 17:00:00');
    }

    protected function seedLeaveScenarios(Collection $employees): void
    {
        $leaveTypes = LeaveType::query()->get()->keyBy('leave_type_code');

        $this->createLeave(
            $employees->get('leave_whole_day'),
            $leaveTypes->get('VL'),
            '2026-03-09',
            '2026-03-09',
            1,
            'Vacation leave for DTR full-day validation.',
        );
        $this->createLeave(
            $employees->get('leave_whole_day'),
            $leaveTypes->get('EL'),
            '2026-03-13',
            '2026-03-13',
            1,
            'Emergency leave for DTR full-day validation.',
        );
        $this->createLeave(
            $employees->get('leave_partial'),
            $leaveTypes->get('SL'),
            '2026-03-04',
            '2026-03-04',
            0.5,
            'Half-day sick leave with afternoon attendance.',
        );
        $this->createLeave(
            $employees->get('leave_partial'),
            $leaveTypes->get('VL'),
            '2026-03-06',
            '2026-03-06',
            0.5,
            'Half-day vacation leave with morning attendance.',
        );
    }

    protected function seedOvertimeScenarios(Collection $employees): void
    {
        $this->createOvertimeRequest($employees->get('approved_ot'), '2026-03-02', '17:00:00', '19:00:00', 2, 'Approved OT on regular workday.');
        $this->createOvertimeRequest($employees->get('approved_ot'), '2026-03-05', '17:00:00', '19:00:00', 2, 'Approved OT on regular holiday.');
        $this->createOvertimeRequest($employees->get('approved_ot'), '2026-03-12', '17:00:00', '20:00:00', 3, 'Approved OT on special working holiday.');
        $this->createOvertimeRequest($employees->get('rest_day_ot'), '2026-03-07', '09:00:00', '13:00:00', 4, 'Approved OT on rest day.');
        $this->createOvertimeRequest($employees->get('rest_day_ot'), '2026-03-15', '10:00:00', '14:00:00', 4, 'Approved OT on rest day.');
    }

    protected function createLog(
        Employee $employee,
        string $attendanceDate,
        ?string $clockInAt,
        ?string $clockOutAt,
        ?int $workedMinutes = null,
    ): void {
        AttendanceLog::query()->create([
            'user_id' => $employee->user->id,
            'employee_id' => $employee->id,
            'timezone' => self::TIMEZONE,
            'attendance_date' => $attendanceDate,
            'clock_in_at' => $clockInAt,
            'clock_out_at' => $clockOutAt,
            'worked_minutes' => $workedMinutes ?? $this->resolveWorkedMinutes($clockInAt, $clockOutAt),
        ]);
    }

    protected function resolveWorkedMinutes(?string $clockInAt, ?string $clockOutAt): ?int
    {
        if (! $clockInAt || ! $clockOutAt) {
            return null;
        }

        $clockIn = CarbonImmutable::parse($clockInAt, self::TIMEZONE);
        $clockOut = CarbonImmutable::parse($clockOutAt, self::TIMEZONE);

        if ($clockOut->lessThanOrEqualTo($clockIn)) {
            return null;
        }

        return $clockIn->diffInMinutes($clockOut);
    }

    protected function createLeave(
        Employee $employee,
        ?LeaveType $leaveType,
        string $startDate,
        string $endDate,
        float $numberOfDays,
        string $reason,
    ): void {
        if (! $leaveType) {
            return;
        }

        LeaveRequest::query()->create([
            'employee_id' => $employee->id,
            'leave_type_id' => $leaveType->id,
            'leave_type' => $leaveType->leave_type_name,
            'start_date' => $startDate,
            'end_date' => $endDate,
            'number_of_days' => $numberOfDays,
            'reason' => $reason,
            'status' => 'Approved',
            'submitted_at' => now()->subDays(5),
            'approved_at' => now()->subDays(4),
        ]);
    }

    protected function createOvertimeRequest(
        Employee $employee,
        string $date,
        string $startTime,
        string $endTime,
        float $hours,
        string $reason,
    ): void {
        OvertimeRequest::query()->create([
            'employee_id' => $employee->id,
            'overtime_date' => $date,
            'start_time' => $startTime,
            'end_time' => $endTime,
            'filing_type' => 'Post-shift',
            'requested_hours' => $hours,
            'reason' => $reason,
            'status' => 'Approved',
            'submitted_at' => now()->subDays(3),
            'approved_at' => now()->subDays(2),
        ]);
    }

    protected function generateStoredScenarioReport(Collection $employees): void
    {
        $admin = User::query()->where('email', 'admin@example.com')->first();

        if (! $admin) {
            return;
        }

        GeneratedDtrReport::query()
            ->where('batch_name', self::BATCH_NAME)
            ->delete();

        /** @var AttendanceReportService $attendanceReportService */
        $attendanceReportService = app(AttendanceReportService::class);
        $reportData = $attendanceReportService->generate($admin, [
            'start_date' => self::START_DATE,
            'end_date' => self::END_DATE,
            'employee_ids' => $employees->pluck('id')->all(),
        ]);

        $report = GeneratedDtrReport::query()->create([
            'generated_by_user_id' => $admin->id,
            'scope_type' => 'section',
            'division' => self::DIVISION,
            'section' => self::SECTION,
            'batch_name' => self::BATCH_NAME,
            'start_date' => self::START_DATE,
            'end_date' => self::END_DATE,
            'employee_count' => $employees->count(),
            'filter_snapshot' => [
                'scope' => 'section',
                'division' => self::DIVISION,
                'section' => self::SECTION,
                'start_date' => self::START_DATE,
                'end_date' => self::END_DATE,
                'employee_ids' => $employees->pluck('id')->all(),
            ],
            'report_data' => $reportData,
            'generated_at' => now(),
        ]);

        GeneratedDtrReportRecipient::query()->insert(
            $employees->map(fn (Employee $employee) => [
                'generated_dtr_report_id' => $report->id,
                'employee_id' => $employee->id,
                'user_id' => $employee->user?->id,
                'created_at' => now(),
                'updated_at' => now(),
            ])->all()
        );
    }
}
