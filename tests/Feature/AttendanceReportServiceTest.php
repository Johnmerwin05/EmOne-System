<?php

namespace Tests\Feature;

use App\Models\AttendanceLog;
use App\Models\Employee;
use App\Models\EmployeeSchedule;
use App\Models\LeaveRequest;
use App\Models\LeaveType;
use App\Models\OvertimeRequest;
use App\Models\ScheduleAssignment;
use App\Models\User;
use App\Services\AttendanceReportService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AttendanceReportServiceTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_calculates_late_and_ignores_extra_hours_without_approved_ot(): void
    {
        [$user, $employee] = $this->createEmployeeUser('EMP-2001');
        $this->assignWorkSchedule($employee, '2026-04-10', '2026-04-10', '09:00:00', '18:00:00', [
            'grace_period_minutes' => 10,
            'unpaid_break_minutes' => 60,
        ]);
        $this->createAttendanceLog($user, $employee, '2026-04-10', '2026-04-10 09:20:00', '2026-04-10 18:30:00');

        $row = $this->generateRow($user, '2026-04-10');

        $this->assertSame(10, $row['late_minutes']);
        $this->assertSame(0, $row['overtime_minutes']);
        $this->assertSame(490, $row['worked_minutes']);
        $this->assertSame('present', $row['status']);
        $this->assertTrue(collect($row['annotations'])->contains(fn (array $item) => $item['code'] === 'XH'));
        $this->assertFalse(collect($row['annotations'])->contains(fn (array $item) => $item['code'] === 'OT'));
    }

    public function test_it_counts_only_approved_overtime_minutes(): void
    {
        [$user, $employee] = $this->createEmployeeUser('EMP-2002');
        $this->assignWorkSchedule($employee, '2026-04-11', '2026-04-11', '09:00:00', '18:00:00');
        $this->createAttendanceLog($user, $employee, '2026-04-11', '2026-04-11 09:00:00', '2026-04-11 19:00:00');
        $this->createApprovedOvertime($employee, '2026-04-11', '18:00:00', '20:00:00', 2);

        $row = $this->generateRow($user, '2026-04-11');

        $this->assertSame(60, $row['overtime_minutes']);
        $this->assertTrue(collect($row['annotations'])->contains(fn (array $item) => $item['code'] === 'OT'));
    }

    public function test_it_marks_incomplete_logs_as_needing_correction_instead_of_failing_the_report(): void
    {
        [$user, $employee] = $this->createEmployeeUser('EMP-2003');
        $this->assignWorkSchedule($employee, '2026-04-12', '2026-04-12');
        $this->createAttendanceLog($user, $employee, '2026-04-12', '2026-04-12 09:00:00', null);

        $report = $this->generateReport($user, '2026-04-12');
        $row = $report['employees'][0]['rows'][0];

        $this->assertSame('needs_correction', $row['status']);
        $this->assertTrue($report['validation_summary']['has_issues']);
        $this->assertTrue(collect($row['annotations'])->contains(fn (array $item) => $item['code'] === 'COR'));
    }

    public function test_it_flags_attendance_without_schedule(): void
    {
        [$user, $employee] = $this->createEmployeeUser('EMP-2004');
        $this->createAttendanceLog($user, $employee, '2026-04-13', '2026-04-13 09:00:00', '2026-04-13 17:00:00');

        $row = $this->generateRow($user, '2026-04-13');

        $this->assertSame('attendance_without_schedule', $row['status']);
        $this->assertTrue(collect($row['annotations'])->contains(fn (array $item) => $item['code'] === 'NWS'));
    }

    public function test_it_includes_approved_leave_without_marking_the_day_absent(): void
    {
        [$user, $employee] = $this->createEmployeeUser('EMP-2005');
        $leaveType = LeaveType::query()->create([
            'leave_type_code' => 'VL',
            'leave_type_name' => 'Vacation Leave',
        ]);
        $this->assignWorkSchedule($employee, '2026-04-14', '2026-04-14');
        LeaveRequest::query()->create([
            'employee_id' => $employee->id,
            'leave_type_id' => $leaveType->id,
            'leave_type' => 'Vacation Leave',
            'start_date' => '2026-04-14',
            'end_date' => '2026-04-14',
            'number_of_days' => 1,
            'reason' => 'Approved leave',
            'status' => 'Approved',
            'approved_at' => now(),
        ]);

        $row = $this->generateRow($user, '2026-04-14');

        $this->assertSame('leave', $row['status']);
        $this->assertFalse($row['absent']);
        $this->assertSame('VL', $row['leave']['code']);
    }

    public function test_it_counts_rest_day_work_as_overtime_when_ot_is_approved(): void
    {
        [$user, $employee] = $this->createEmployeeUser('EMP-2006');
        $this->createAttendanceLog($user, $employee, '2026-04-12', '2026-04-12 09:00:00', '2026-04-12 13:00:00');
        $this->createApprovedOvertime($employee, '2026-04-12', '09:00:00', '13:00:00', 4);

        $row = $this->generateRow($user, '2026-04-12');

        $this->assertSame('attendance_without_schedule', $row['status']);
        $this->assertTrue($row['rest_day_flag']);
        $this->assertSame(240, $row['overtime_minutes']);
        $this->assertTrue(collect($row['annotations'])->contains(fn (array $item) => $item['code'] === 'RD'));
    }

    public function test_it_handles_cross_midnight_shifts(): void
    {
        [$user, $employee] = $this->createEmployeeUser('EMP-2007');
        $this->assignWorkSchedule($employee, '2026-04-15', '2026-04-15', '22:00:00', '06:00:00');
        $this->createAttendanceLog($user, $employee, '2026-04-15', '2026-04-15 22:05:00', '2026-04-16 06:10:00');

        $row = $this->generateRow($user, '2026-04-15');

        $this->assertSame(5, $row['late_minutes']);
        $this->assertSame('2026-04-16T06:00:00+00:00', $row['schedule_end']);
        $this->assertSame(475, $row['regular_minutes']);
    }

    public function test_it_merges_multiple_logs_without_double_counting_breaks(): void
    {
        [$user, $employee] = $this->createEmployeeUser('EMP-2008');
        $this->assignWorkSchedule($employee, '2026-04-16', '2026-04-16', '09:00:00', '18:00:00', [
            'unpaid_break_minutes' => 60,
        ]);
        $this->createAttendanceLog($user, $employee, '2026-04-16', '2026-04-16 09:00:00', '2026-04-16 12:00:00');
        $this->createAttendanceLog($user, $employee, '2026-04-16', '2026-04-16 13:00:00', '2026-04-16 18:00:00');

        $row = $this->generateRow($user, '2026-04-16');

        $this->assertSame(480, $row['worked_minutes']);
        $this->assertSame(0, $row['break_minutes']);
        $this->assertTrue(collect($row['annotations'])->contains(fn (array $item) => $item['code'] === 'ML'));
    }

    protected function generateRow(User $user, string $date): array
    {
        return $this->generateReport($user, $date)['employees'][0]['rows'][0];
    }

    protected function generateReport(User $user, string $date): array
    {
        return app(AttendanceReportService::class)->generate($user->fresh(), [
            'start_date' => $date,
            'end_date' => $date,
        ]);
    }

    protected function createEmployeeUser(string $employeeCode): array
    {
        $employee = Employee::query()->create([
            'employee_code' => $employeeCode,
            'first_name' => 'Taylor',
            'middle_name' => null,
            'last_name' => 'Morgan',
            'email' => strtolower($employeeCode).'@example.com',
            'phone' => null,
            'department' => 'HR',
            'section' => 'Operations',
            'position' => 'Coordinator',
            'employment_status' => 'active',
            'standard_timezone' => 'UTC',
            'hire_date' => '2025-01-10',
            'salary' => 32000,
            'address' => null,
            'notes' => null,
        ]);

        $user = User::factory()->create([
            'employee_id' => $employee->id,
            'email' => strtolower($employeeCode).'.user@example.com',
        ]);

        return [$user, $employee];
    }

    protected function assignWorkSchedule(
        Employee $employee,
        string $startDate,
        string $endDate,
        string $timeIn = '09:00:00',
        string $timeOut = '18:00:00',
        array $notes = [],
    ): void {
        $schedule = EmployeeSchedule::query()->create([
            'name' => 'Test Shift',
            'time_in' => $timeIn,
            'time_out' => $timeOut,
            'notes' => $notes === [] ? null : json_encode($notes),
        ]);

        $assignment = ScheduleAssignment::query()->create([
            'employee_schedule_id' => $schedule->id,
            'start_date' => $startDate,
            'end_date' => $endDate,
            'working_days' => [1, 2, 3, 4, 5, 6, 7],
        ]);

        $assignment->employees()->sync([$employee->id]);
    }

    protected function createAttendanceLog(
        User $user,
        Employee $employee,
        string $attendanceDate,
        ?string $clockInAt,
        ?string $clockOutAt,
    ): void {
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

    protected function createApprovedOvertime(
        Employee $employee,
        string $date,
        string $startTime,
        string $endTime,
        float $hours,
    ): void {
        OvertimeRequest::query()->create([
            'employee_id' => $employee->id,
            'overtime_date' => $date,
            'start_time' => $startTime,
            'end_time' => $endTime,
            'filing_type' => 'Post-shift',
            'requested_hours' => $hours,
            'reason' => 'Required overtime',
            'status' => 'Approved',
            'approved_at' => now(),
        ]);
    }
}
