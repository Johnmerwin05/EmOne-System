<?php

namespace Tests\Feature;

use App\Models\AttendanceLog;
use App\Models\Employee;
use App\Models\EmployeeSchedule;
use App\Models\OvertimeRequest;
use App\Models\ScheduleAssignment;
use App\Models\SystemSetting;
use App\Models\User;
use App\Services\AttendanceReportService;
use App\Services\WorkCalendarService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class HolidayPayComputationTest extends TestCase
{
    use RefreshDatabase;

    public function test_regular_holiday_worked_uses_double_pay_and_holiday_ot_multiplier(): void
    {
        [$user, $employee] = $this->createEmployeeUser('HLP-0001');
        $this->configureHoliday('2026-03-05', 'regular_holiday');
        $this->assignSchedule($employee, '2026-03-05', '2026-03-05');
        $this->createLog($user, $employee, '2026-03-05', '2026-03-05 08:00:00', '2026-03-05 18:00:00');
        $this->createApprovedOvertime($employee, '2026-03-05', '17:00:00', '18:00:00', 1);

        $row = $this->generateRow($user, '2026-03-05');

        $this->assertSame('regular_holiday', $row['holiday_rule_key']);
        $this->assertSame(540, $row['holiday_actual_worked_minutes']);
        $this->assertSame(9.0, $row['holiday_actual_worked_hours']);
        $this->assertSame('8.00', $row['display']['worked_hours']);
        $this->assertSame('9.00', $row['display']['holiday_actual_worked_hours']);
        $this->assertSame(2.0, $row['holiday_pay_multiplier']);
        $this->assertSame(2.6, $row['holiday_overtime_multiplier']);
        $this->assertEquals(2153.84, $row['holiday_pay_amount']);
        $this->assertEquals(350.0, $row['holiday_overtime_amount']);
    }

    public function test_regular_holiday_unworked_defaults_to_paid_day(): void
    {
        [$user, $employee] = $this->createEmployeeUser('HLP-0002');
        $this->configureHoliday('2026-03-05', 'regular_holiday');

        $row = $this->generateRow($user, '2026-03-05');

        $this->assertSame(1.0, $row['holiday_unworked_multiplier']);
        $this->assertEquals(1076.92, $row['holiday_pay_amount']);
        $this->assertSame(480, $row['holiday_payable_minutes']);
        $this->assertSame('8.00', $row['display']['worked_hours']);
        $this->assertNull($row['holiday_actual_worked_minutes']);
        $this->assertNull($row['holiday_actual_worked_hours']);
        $this->assertNull($row['display']['holiday_actual_worked_hours']);
    }

    public function test_special_non_working_holiday_worked_uses_130_percent_multiplier(): void
    {
        [$user, $employee] = $this->createEmployeeUser('HLP-0003');
        $this->configureHoliday('2026-03-11', 'special_non_working_holiday');
        $this->createLog($user, $employee, '2026-03-11', '2026-03-11 08:00:00', '2026-03-11 17:00:00');

        $row = $this->generateRow($user, '2026-03-11');

        $this->assertSame('special_non_working_holiday', $row['holiday_rule_key']);
        $this->assertSame('8.00', $row['display']['worked_hours']);
        $this->assertSame(1.3, $row['holiday_pay_multiplier']);
        $this->assertEquals(1400.0, $row['holiday_pay_amount']);
    }

    public function test_special_non_working_holiday_unworked_defaults_to_no_work_no_pay(): void
    {
        [$user, $employee] = $this->createEmployeeUser('HLP-0004');
        $this->configureHoliday('2026-03-11', 'special_non_working_holiday');

        $row = $this->generateRow($user, '2026-03-11');

        $this->assertSame(0.0, $row['holiday_pay_amount']);
        $this->assertTrue($row['holiday_flag']);
        $this->assertSame('8.00', $row['display']['worked_hours']);
    }

    public function test_regular_holiday_rest_day_work_uses_rest_day_holiday_multiplier(): void
    {
        [$user, $employee] = $this->createEmployeeUser('HLP-0005');
        $this->configureHoliday('2026-03-08', 'regular_holiday');
        $this->createLog($user, $employee, '2026-03-08', '2026-03-08 09:00:00', '2026-03-08 13:00:00');
        $this->createApprovedOvertime($employee, '2026-03-08', '09:00:00', '13:00:00', 4);

        $row = $this->generateRow($user, '2026-03-08');

        $this->assertTrue($row['rest_day_flag']);
        $this->assertSame(2.6, $row['holiday_pay_multiplier']);
        $this->assertEquals(1400.0, $row['holiday_pay_amount']);
    }

    public function test_special_working_holiday_is_treated_as_ordinary_workday_by_default(): void
    {
        [$user, $employee] = $this->createEmployeeUser('HLP-0006');
        $this->configureHoliday('2026-03-12', 'special_working_holiday');
        $this->assignSchedule($employee, '2026-03-12', '2026-03-12');
        $this->createLog($user, $employee, '2026-03-12', '2026-03-12 08:00:00', '2026-03-12 17:00:00');

        $row = $this->generateRow($user, '2026-03-12');

        $this->assertSame(1.0, $row['holiday_pay_multiplier']);
        $this->assertEquals(1076.92, $row['holiday_pay_amount']);
        $this->assertNull($row['holiday_actual_worked_minutes']);
        $this->assertNull($row['holiday_actual_worked_hours']);
        $this->assertNull($row['display']['holiday_actual_worked_hours']);
    }

    public function test_company_holiday_uses_configurable_rule(): void
    {
        $settings = SystemSetting::current();
        $rules = $settings->holiday_pay_rules ?? SystemSetting::defaultHolidayPayRules();
        $rules['rules']['company_holiday']['worked_multiplier'] = 1.75;
        $rules['rules']['company_holiday']['unworked_multiplier'] = 0.5;
        $rules['rules']['company_holiday']['schedule_required'] = false;
        $settings->update(['holiday_pay_rules' => $rules]);
        SystemSetting::refreshCache();

        [$user, $employee] = $this->createEmployeeUser('HLP-0007');
        $calendar = app(WorkCalendarService::class)->ensureYear(2026);
        $calendar->days()->whereDate('date', '2026-03-10')->update(['is_working_day' => false]);
        $this->createLog($user, $employee, '2026-03-10', '2026-03-10 08:00:00', '2026-03-10 17:00:00');

        $row = $this->generateRow($user, '2026-03-10');

        $this->assertSame('company_holiday', $row['holiday_rule_key']);
        $this->assertSame('8.00', $row['display']['worked_hours']);
        $this->assertSame(1.75, $row['holiday_pay_multiplier']);
    }

    protected function generateRow(User $user, string $date): array
    {
        return app(AttendanceReportService::class)->generate($user->fresh(), [
            'start_date' => $date,
            'end_date' => $date,
        ])['employees'][0]['rows'][0];
    }

    protected function createEmployeeUser(string $employeeCode): array
    {
        $employee = Employee::query()->create([
            'employee_code' => $employeeCode,
            'first_name' => 'Holiday',
            'middle_name' => null,
            'last_name' => 'Worker',
            'email' => strtolower($employeeCode).'@example.com',
            'phone' => null,
            'department' => 'HR',
            'section' => 'Operations',
            'position' => 'Coordinator',
            'employment_status' => 'regular',
            'hire_date' => '2025-01-10',
            'salary' => 28000,
            'address' => null,
            'notes' => null,
        ]);

        $user = User::factory()->create([
            'employee_id' => $employee->id,
            'email' => strtolower($employeeCode).'.user@example.com',
        ]);

        return [$user, $employee];
    }

    protected function assignSchedule(Employee $employee, string $startDate, string $endDate): void
    {
        $schedule = EmployeeSchedule::query()->create([
            'name' => 'Holiday Shift',
            'time_in' => '08:00:00',
            'time_out' => '17:00:00',
            'notes' => json_encode([
                'unpaid_break_minutes' => 60,
            ]),
        ]);

        $assignment = ScheduleAssignment::query()->create([
            'employee_schedule_id' => $schedule->id,
            'start_date' => $startDate,
            'end_date' => $endDate,
            'working_days' => [1, 2, 3, 4, 5],
        ]);

        $assignment->employees()->sync([$employee->id]);
    }

    protected function configureHoliday(string $date, string $holidayType): void
    {
        $service = app(WorkCalendarService::class);
        $service->ensureYear(2026);
        $service->createHoliday(2026, [
            'date' => $date,
            'name' => 'Configured Holiday',
            'holiday_type' => $holidayType,
            'description' => 'Holiday pay test',
        ]);
    }

    protected function createLog(User $user, Employee $employee, string $attendanceDate, ?string $clockInAt, ?string $clockOutAt): void
    {
        AttendanceLog::query()->create([
            'user_id' => $user->id,
            'employee_id' => $employee->id,
            'timezone' => 'UTC',
            'attendance_date' => $attendanceDate,
            'clock_in_at' => $clockInAt,
            'clock_out_at' => $clockOutAt,
            'worked_minutes' => null,
        ]);
    }

    protected function createApprovedOvertime(Employee $employee, string $date, string $startTime, string $endTime, float $hours): void
    {
        OvertimeRequest::query()->create([
            'employee_id' => $employee->id,
            'overtime_date' => $date,
            'start_time' => $startTime,
            'end_time' => $endTime,
            'filing_type' => 'Post-shift',
            'requested_hours' => $hours,
            'reason' => 'Holiday overtime',
            'status' => 'Approved',
            'approved_at' => now(),
        ]);
    }
}
