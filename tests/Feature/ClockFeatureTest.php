<?php

namespace Tests\Feature;

use App\Models\AttendanceLog;
use App\Models\EmployeeSchedule;
use App\Models\Employee;
use App\Models\ScheduleAssignment;
use App\Models\SystemSetting;
use App\Models\User;
use App\Models\WorkCalendar;
use App\Models\WorkCalendarDay;
use App\Support\SystemTimezone;
use App\Support\UserActivity;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ClockFeatureTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_clock_in_and_clock_out_with_server_time(): void
    {
        Storage::fake('public');
        SystemSetting::current()->update(['timezone' => 'America/New_York']);
        SystemTimezone::refresh();

        $employee = Employee::query()->create([
            'employee_code' => 'EMP-0100',
            'first_name' => 'Casey',
            'middle_name' => null,
            'last_name' => 'Rivera',
            'email' => 'casey@example.com',
            'phone' => null,
            'department' => 'HR',
            'section' => 'Operations',
            'position' => 'Coordinator',
            'employment_status' => 'active',
            'standard_timezone' => 'America/Los_Angeles',
            'hire_date' => '2025-01-10',
            'salary' => 32000,
            'sick_leave_balance' => 5,
            'vacation_leave_balance' => 8,
            'address' => null,
            'notes' => null,
        ]);

        $user = User::factory()->create([
            'employee_id' => $employee->id,
            'email' => 'casey.user@example.com',
        ]);

        CarbonImmutable::setTestNow('2026-03-12 12:00:00 UTC');
        $this->assignWorkSchedule($employee, '2026-03-12', '2026-03-12');

        $clockInResponse = $this->clockIn($user);

        $clockInResponse
            ->assertOk()
            ->assertJsonPath('data.is_clocked_in', true)
            ->assertJsonPath('data.timezone', 'America/New_York');

        $this->assertDatabaseHas('attendance_logs', [
            'user_id' => $user->id,
            'employee_id' => $employee->id,
            'timezone' => 'America/New_York',
            'attendance_date' => '2026-03-12',
        ]);
        $this->assertDatabaseHas('attendance_photo_captures', [
            'user_id' => $user->id,
            'employee_id' => $employee->id,
            'action_type' => 'clock-in',
            'timezone' => 'America/New_York',
        ]);

        CarbonImmutable::setTestNow('2026-03-12 20:30:00 UTC');

        $clockOutResponse = $this->clockOut($user);

        $clockOutResponse
            ->assertOk()
            ->assertJsonPath('data.is_clocked_in', false)
            ->assertJsonPath('data.has_completed_attendance_today', true)
            ->assertJsonPath('data.can_clock_in', false);

        $log = AttendanceLog::query()->firstOrFail();

        $this->assertSame(510, $log->worked_minutes);
        $this->assertDatabaseHas('attendance_photo_captures', [
            'attendance_log_id' => $log->id,
            'user_id' => $user->id,
            'action_type' => 'clock-out',
        ]);
        Storage::disk('public')->assertExists(
            (string) \App\Models\AttendancePhotoCapture::query()
                ->where('attendance_log_id', $log->id)
                ->where('action_type', 'clock-in')
                ->value('photo_path')
        );
    }

    public function test_user_cannot_clock_in_twice_without_clocking_out(): void
    {
        Storage::fake('public');
        SystemSetting::current()->update(['timezone' => 'America/Los_Angeles']);
        SystemTimezone::refresh();

        $employee = Employee::query()->create([
            'employee_code' => 'EMP-0101',
            'first_name' => 'Jamie',
            'middle_name' => null,
            'last_name' => 'Stone',
            'email' => 'jamie@example.com',
            'phone' => null,
            'department' => 'IT',
            'section' => 'Support',
            'position' => 'Specialist',
            'employment_status' => 'active',
            'standard_timezone' => 'UTC',
            'hire_date' => '2025-01-10',
            'salary' => 32000,
            'sick_leave_balance' => 5,
            'vacation_leave_balance' => 8,
            'address' => null,
            'notes' => null,
        ]);

        $user = User::factory()->create([
            'employee_id' => $employee->id,
            'email' => 'jamie.user@example.com',
        ]);

        CarbonImmutable::setTestNow('2026-04-04 12:00:00 UTC');
        $this->assignWorkSchedule($employee, '2026-04-04', '2026-04-04');
        $this->clockIn($user)->assertOk();
        $this->clockIn($user)->assertStatus(422);
    }

    public function test_user_cannot_clock_out_before_clocking_in(): void
    {
        Storage::fake('public');
        SystemSetting::current()->update(['timezone' => 'UTC']);
        SystemTimezone::refresh();

        $employee = Employee::query()->create([
            'employee_code' => 'EMP-0102',
            'first_name' => 'Taylor',
            'middle_name' => null,
            'last_name' => 'Ng',
            'email' => 'taylor@example.com',
            'phone' => null,
            'department' => 'Finance',
            'section' => 'Accounting',
            'position' => 'Analyst',
            'employment_status' => 'active',
            'standard_timezone' => 'UTC',
            'hire_date' => '2025-01-10',
            'salary' => 32000,
            'sick_leave_balance' => 5,
            'vacation_leave_balance' => 8,
            'address' => null,
            'notes' => null,
        ]);

        $user = User::factory()->create([
            'employee_id' => $employee->id,
            'email' => 'taylor.user@example.com',
        ]);

        CarbonImmutable::setTestNow('2026-04-04 12:00:00 UTC');
        $this->assignWorkSchedule($employee, '2026-04-04', '2026-04-04');
        $this->clockOut($user)
            ->assertStatus(422)
            ->assertJsonPath('message', 'You cannot clock out before clocking in.');
    }

    public function test_user_cannot_clock_in_again_after_completing_today_until_next_day(): void
    {
        Storage::fake('public');
        SystemSetting::current()->update(['timezone' => 'UTC']);
        SystemTimezone::refresh();

        $employee = Employee::query()->create([
            'employee_code' => 'EMP-0103',
            'first_name' => 'Morgan',
            'middle_name' => null,
            'last_name' => 'Diaz',
            'email' => 'morgan@example.com',
            'phone' => null,
            'department' => 'Operations',
            'section' => 'Field',
            'position' => 'Officer',
            'employment_status' => 'active',
            'standard_timezone' => 'UTC',
            'hire_date' => '2025-01-10',
            'salary' => 32000,
            'sick_leave_balance' => 5,
            'vacation_leave_balance' => 8,
            'address' => null,
            'notes' => null,
        ]);

        $user = User::factory()->create([
            'employee_id' => $employee->id,
            'email' => 'morgan.user@example.com',
        ]);

        $this->assignWorkSchedule($employee, '2026-03-12', '2026-03-13');
        CarbonImmutable::setTestNow('2026-03-12 08:00:00 UTC');
        $this->clockIn($user)->assertOk();
        CarbonImmutable::setTestNow('2026-03-12 17:00:00 UTC');
        $this->clockOut($user)->assertOk();
        $this->clockIn($user)->assertStatus(422)->assertJsonPath('message', 'You have already completed attendance for today.');

        CarbonImmutable::setTestNow('2026-03-13 08:00:00 UTC');
        $this->clockIn($user)->assertOk()->assertJsonPath('data.can_clock_out', true);
    }

    public function test_completed_record_from_previous_business_day_does_not_block_today_clock_in(): void
    {
        Storage::fake('public');
        SystemSetting::current()->update(['timezone' => 'Asia/Taipei']);
        SystemTimezone::refresh();

        $employee = Employee::query()->create([
            'employee_code' => 'EMP-0104',
            'first_name' => 'Riley',
            'middle_name' => null,
            'last_name' => 'Tan',
            'email' => 'riley@example.com',
            'phone' => null,
            'department' => 'Operations',
            'section' => 'Support',
            'position' => 'Associate',
            'employment_status' => 'active',
            'standard_timezone' => 'UTC',
            'hire_date' => '2025-01-10',
            'salary' => 32000,
            'sick_leave_balance' => 5,
            'vacation_leave_balance' => 8,
            'address' => null,
            'notes' => null,
        ]);

        $user = User::factory()->create([
            'employee_id' => $employee->id,
            'email' => 'riley.user@example.com',
        ]);

        $this->assignWorkSchedule($employee, '2026-03-31', '2026-03-31');
        AttendanceLog::query()->create([
            'user_id' => $user->id,
            'employee_id' => $employee->id,
            'timezone' => 'Asia/Taipei',
            'attendance_date' => '2026-03-30',
            'clock_in_at' => '2026-03-29 16:46:00',
            'clock_out_at' => '2026-03-29 16:46:30',
            'worked_minutes' => 0,
        ]);

        CarbonImmutable::setTestNow('2026-03-30 16:00:00 UTC');

        $status = UserActivity::dashboardPayload($user->fresh());

        $this->assertSame('2026-03-31', $status['clock']['attendance_date']);
        $this->assertFalse($status['clock']['has_completed_attendance_today']);
        $this->assertTrue($status['clock']['can_clock_in']);

        $this->clockIn($user)
            ->assertOk()
            ->assertJsonPath('data.attendance_date', '2026-03-31')
            ->assertJsonPath('data.can_clock_out', true)
            ->assertJsonPath('data.has_completed_attendance_today', false);

        $this->assertDatabaseHas('attendance_logs', [
            'user_id' => $user->id,
            'attendance_date' => '2026-03-31',
        ]);
    }

    public function test_clock_out_allows_previous_business_day_active_record_with_warning(): void
    {
        Storage::fake('public');
        SystemSetting::current()->update(['timezone' => 'Asia/Taipei']);
        SystemTimezone::refresh();

        $employee = Employee::query()->create([
            'employee_code' => 'EMP-0105',
            'first_name' => 'Alex',
            'middle_name' => null,
            'last_name' => 'Yu',
            'email' => 'alex@example.com',
            'phone' => null,
            'department' => 'IT',
            'section' => 'Infrastructure',
            'position' => 'Engineer',
            'employment_status' => 'active',
            'standard_timezone' => 'UTC',
            'hire_date' => '2025-01-10',
            'salary' => 32000,
            'sick_leave_balance' => 5,
            'vacation_leave_balance' => 8,
            'address' => null,
            'notes' => null,
        ]);

        $user = User::factory()->create([
            'employee_id' => $employee->id,
            'email' => 'alex.user@example.com',
        ]);

        $this->assignWorkSchedule($employee, '2026-03-31', '2026-03-31');
        AttendanceLog::query()->create([
            'user_id' => $user->id,
            'employee_id' => $employee->id,
            'timezone' => 'Asia/Taipei',
            'attendance_date' => '2026-03-30',
            'clock_in_at' => '2026-03-29 15:30:00',
            'clock_out_at' => null,
        ]);

        CarbonImmutable::setTestNow('2026-03-30 16:00:00 UTC');

        $this->clockOut($user)
            ->assertOk()
            ->assertJsonPath('message', 'Clocked out successfully.')
            ->assertJsonPath('warning', 'You do not have a clock-out record for yesterday.')
            ->assertJsonPath('data.is_clocked_in', false)
            ->assertJsonPath('data.can_clock_out', false);

        $log = AttendanceLog::query()->where('user_id', $user->id)->firstOrFail();

        $this->assertSame('2026-03-30 16:00:00', $log->clock_out_at?->setTimezone('UTC')->format('Y-m-d H:i:s'));
        $this->assertSame(1470, $log->worked_minutes);
    }

    public function test_user_cannot_clock_in_without_a_valid_schedule_for_today(): void
    {
        Storage::fake('public');
        SystemSetting::current()->update(['timezone' => 'UTC']);
        SystemTimezone::refresh();

        $employee = Employee::query()->create([
            'employee_code' => 'EMP-0106',
            'first_name' => 'Jordan',
            'middle_name' => null,
            'last_name' => 'Reed',
            'email' => 'jordan@example.com',
            'phone' => null,
            'department' => 'Operations',
            'section' => 'Support',
            'position' => 'Associate',
            'employment_status' => 'active',
            'standard_timezone' => 'UTC',
            'hire_date' => '2025-01-10',
            'salary' => 32000,
            'sick_leave_balance' => 5,
            'vacation_leave_balance' => 8,
            'address' => null,
            'notes' => null,
        ]);

        $user = User::factory()->create([
            'employee_id' => $employee->id,
            'email' => 'jordan.user@example.com',
        ]);

        CarbonImmutable::setTestNow('2026-03-15 08:00:00 UTC');

        $this->clockIn($user)
            ->assertStatus(422)
            ->assertJsonPath('message', 'You do not have an assigned work schedule for today.');
    }

    public function test_user_cannot_clock_out_without_a_valid_schedule_for_today(): void
    {
        Storage::fake('public');
        SystemSetting::current()->update(['timezone' => 'UTC']);
        SystemTimezone::refresh();

        $employee = Employee::query()->create([
            'employee_code' => 'EMP-0107',
            'first_name' => 'Avery',
            'middle_name' => null,
            'last_name' => 'Cole',
            'email' => 'avery@example.com',
            'phone' => null,
            'department' => 'Finance',
            'section' => 'Accounting',
            'position' => 'Analyst',
            'employment_status' => 'active',
            'standard_timezone' => 'UTC',
            'hire_date' => '2025-01-10',
            'salary' => 32000,
            'sick_leave_balance' => 5,
            'vacation_leave_balance' => 8,
            'address' => null,
            'notes' => null,
        ]);

        $user = User::factory()->create([
            'employee_id' => $employee->id,
            'email' => 'avery.user@example.com',
        ]);

        $this->assignWorkSchedule($employee, '2026-03-14', '2026-03-14');

        AttendanceLog::query()->create([
            'user_id' => $user->id,
            'employee_id' => $employee->id,
            'timezone' => 'UTC',
            'attendance_date' => '2026-03-14',
            'clock_in_at' => '2026-03-14 08:00:00',
            'clock_out_at' => null,
        ]);

        CarbonImmutable::setTestNow('2026-03-15 08:00:00 UTC');

        $this->clockOut($user)
            ->assertStatus(422)
            ->assertJsonPath('message', 'You do not have an assigned work schedule for today.');
    }

    public function test_clock_actions_require_a_photo_upload(): void
    {
        Storage::fake('public');
        SystemSetting::current()->update(['timezone' => 'UTC']);
        SystemTimezone::refresh();

        $employee = Employee::query()->create([
            'employee_code' => 'EMP-0108',
            'first_name' => 'Harper',
            'middle_name' => null,
            'last_name' => 'Lopez',
            'email' => 'harper@example.com',
            'phone' => null,
            'department' => 'Operations',
            'section' => 'Support',
            'position' => 'Associate',
            'employment_status' => 'active',
            'standard_timezone' => 'UTC',
            'hire_date' => '2025-01-10',
            'salary' => 32000,
            'sick_leave_balance' => 5,
            'vacation_leave_balance' => 8,
            'address' => null,
            'notes' => null,
        ]);

        $user = User::factory()->create([
            'employee_id' => $employee->id,
            'email' => 'harper.user@example.com',
        ]);

        CarbonImmutable::setTestNow('2026-04-04 12:00:00 UTC');
        $this->assignWorkSchedule($employee, '2026-04-04', '2026-04-04');

        $this->actingAs($user)
            ->post('/clock/in', [], ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['photo']);
    }

    protected function clockIn(User $user)
    {
        return $this->actingAs($user)->post('/clock/in', [
            'photo' => $this->attendancePhoto(),
        ], [
            'Accept' => 'application/json',
        ]);
    }

    protected function clockOut(User $user)
    {
        return $this->actingAs($user)->post('/clock/out', [
            'photo' => $this->attendancePhoto(),
        ], [
            'Accept' => 'application/json',
        ]);
    }

    protected function attendancePhoto(): UploadedFile
    {
        return UploadedFile::fake()->image('attendance.jpg', 1280, 720);
    }

    protected function assignWorkSchedule(Employee $employee, string $startDate, string $endDate): void
    {
        $start = CarbonImmutable::parse($startDate);
        $end = CarbonImmutable::parse($endDate);

        foreach (range((int) $start->year, (int) $end->year) as $year) {
            $calendar = WorkCalendar::query()->firstOrCreate(
                ['year' => $year],
                ['name' => sprintf('%d Work Calendar', $year)],
            );

            $cursor = CarbonImmutable::create($year, 1, 1, 0, 0, 0, 'UTC');
            $yearEnd = $cursor->endOfYear();

            while ($cursor->lessThanOrEqualTo($yearEnd)) {
                WorkCalendarDay::query()->firstOrCreate(
                    [
                        'work_calendar_id' => $calendar->id,
                        'date' => $cursor->format('Y-m-d'),
                    ],
                    [
                        'is_working_day' => ! $cursor->isWeekend(),
                    ],
                );

                $cursor = $cursor->addDay();
            }
        }

        $cursor = $start;

        while ($cursor->lessThanOrEqualTo($end)) {
            WorkCalendarDay::query()
                ->whereDate('date', $cursor->format('Y-m-d'))
                ->update(['is_working_day' => true]);

            $cursor = $cursor->addDay();
        }

        $schedule = EmployeeSchedule::query()->create([
            'name' => 'Regular Day Shift',
            'time_in' => '09:00:00',
            'time_out' => '18:00:00',
        ]);

        $assignment = ScheduleAssignment::query()->create([
            'employee_schedule_id' => $schedule->id,
            'start_date' => $startDate,
            'end_date' => $endDate,
            'working_days' => [1, 2, 3, 4, 5, 6, 7],
        ]);

        $assignment->employees()->sync([$employee->id]);
    }
}
