<?php

namespace Tests\Feature;

use App\Models\AttendanceLog;
use App\Models\Employee;
use App\Models\SystemSetting;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ClockFeatureTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_clock_in_and_clock_out_with_server_time(): void
    {
        SystemSetting::current()->update(['timezone' => 'America/New_York']);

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

        $clockInResponse = $this->actingAs($user)->postJson('/clock/in');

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

        CarbonImmutable::setTestNow('2026-03-12 20:30:00 UTC');

        $clockOutResponse = $this->actingAs($user)->postJson('/clock/out');

        $clockOutResponse
            ->assertOk()
            ->assertJsonPath('data.is_clocked_in', false)
            ->assertJsonPath('data.has_completed_attendance_today', true)
            ->assertJsonPath('data.can_clock_in', false);

        $log = AttendanceLog::query()->firstOrFail();

        $this->assertSame(510, $log->worked_minutes);
    }

    public function test_user_cannot_clock_in_twice_without_clocking_out(): void
    {
        SystemSetting::current()->update(['timezone' => 'America/Los_Angeles']);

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

        $this->actingAs($user)->postJson('/clock/in')->assertOk();
        $this->actingAs($user)->postJson('/clock/in')->assertStatus(422);
    }

    public function test_user_cannot_clock_out_before_clocking_in(): void
    {
        SystemSetting::current()->update(['timezone' => 'UTC']);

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

        $this->actingAs($user)
            ->postJson('/clock/out')
            ->assertStatus(422)
            ->assertJsonPath('message', 'You cannot clock out before clocking in.');
    }

    public function test_user_cannot_clock_in_again_after_completing_today_until_next_day(): void
    {
        SystemSetting::current()->update(['timezone' => 'UTC']);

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

        CarbonImmutable::setTestNow('2026-03-12 08:00:00 UTC');
        $this->actingAs($user)->postJson('/clock/in')->assertOk();
        CarbonImmutable::setTestNow('2026-03-12 17:00:00 UTC');
        $this->actingAs($user)->postJson('/clock/out')->assertOk();
        $this->actingAs($user)->postJson('/clock/in')->assertStatus(422)->assertJsonPath('message', 'You have already completed attendance for today.');

        CarbonImmutable::setTestNow('2026-03-13 08:00:00 UTC');
        $this->actingAs($user)->postJson('/clock/in')->assertOk()->assertJsonPath('data.can_clock_out', true);
    }
}
