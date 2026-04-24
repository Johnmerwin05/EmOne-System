<?php

namespace Tests\Feature;

use App\Models\Employee;
use App\Models\GeneratedDtrReport;
use App\Jobs\ProcessPayrollRunJob;
use App\Models\PayrollRun;
use App\Models\Payslip;
use App\Models\User;
use App\Services\PayrollService;
use App\Support\PayrollProgressTracker;
use Database\Seeders\PayrollDeductionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class PayrollServiceTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_processes_a_generated_dtr_batch_and_creates_payslips(): void
    {
        $this->seed(PayrollDeductionSeeder::class);

        $admin = User::factory()->create();
        Role::firstOrCreate(['name' => 'Admin', 'guard_name' => 'web']);
        $admin->assignRole('Admin');

        $employee = Employee::query()->create([
            'employee_code' => 'EMP-PAY-001',
            'first_name' => 'Avery',
            'middle_name' => null,
            'last_name' => 'Stone',
            'email' => 'avery@example.com',
            'phone' => null,
            'department' => 'Finance',
            'section' => 'Payroll',
            'position' => 'Analyst',
            'employment_status' => 'active',
            'standard_timezone' => 'UTC',
            'hire_date' => '2025-01-10',
            'salary' => 30000,
            'address' => null,
            'notes' => null,
        ]);

        $report = GeneratedDtrReport::query()->create([
            'generated_by_user_id' => $admin->id,
            'scope_type' => 'all',
            'division' => null,
            'section' => null,
            'batch_name' => 'APR-2026-A',
            'start_date' => '2026-04-01',
            'end_date' => '2026-04-15',
            'employee_count' => 1,
            'filter_snapshot' => [
                'scope' => 'all',
            ],
            'report_data' => [
                'period' => [
                    'start_date' => '2026-04-01',
                    'end_date' => '2026-04-15',
                    'label' => 'Apr 01, 2026 to Apr 15, 2026',
                    'cutoff_key' => 'first_half',
                ],
                'employees' => [[
                    'employee' => [
                        'id' => $employee->id,
                        'employee_code' => $employee->employee_code,
                        'full_name' => $employee->full_name,
                    ],
                    'summary' => [
                        'regular_minutes' => 4800,
                        'overtime_minutes' => 120,
                        'holiday_pay_amount' => 0,
                        'holiday_overtime_amount' => 0,
                    ],
                    'rows' => [[
                        'regular_minutes' => 4800,
                        'overtime_minutes' => 120,
                        'rest_day_flag' => false,
                        'holiday_code' => null,
                        'holiday_pay_amount' => 0,
                        'holiday_overtime_amount' => 0,
                    ]],
                ]],
            ],
            'generated_at' => now(),
        ]);

        $result = app(PayrollService::class)->processQueuedPayrollRun($admin, $report, [
            'request_token' => (string) Str::uuid(),
        ]);

        $this->assertSame('APR-2026-A', $result['batch_name']);
        $this->assertDatabaseCount('payroll_runs', 1);
        $this->assertDatabaseCount('payroll_run_items', 1);
        $this->assertDatabaseCount('payroll_run_item_deductions', 3);
        $this->assertDatabaseCount('payslips', 1);

        $run = PayrollRun::query()->firstOrFail();
        $this->assertSame('completed', $run->status);
        $this->assertGreaterThan(0, (float) $run->gross_pay_total);
        $this->assertGreaterThan(0, (float) $run->deductions_total);

        $payslip = Payslip::query()->firstOrFail();
        $this->assertSame($employee->id, $payslip->employee_id);
        $this->assertSame((float) data_get($payslip->payload, 'totals.net_pay'), (float) $run->net_pay_total);
    }

    public function test_portal_payslip_detail_allows_the_owner(): void
    {
        $processor = User::factory()->create();
        $employee = Employee::query()->create([
            'employee_code' => 'EMP-PORTAL-001',
            'first_name' => 'Toni',
            'middle_name' => null,
            'last_name' => 'Rivera',
            'email' => 'toni@example.com',
            'phone' => null,
            'department' => 'Finance',
            'section' => 'Payroll',
            'position' => 'Clerk',
            'employment_status' => 'active',
            'standard_timezone' => 'UTC',
            'hire_date' => '2025-02-10',
            'salary' => 22000,
            'address' => null,
            'notes' => null,
        ]);

        $user = User::factory()->create([
            'employee_id' => $employee->id,
        ]);
        $report = GeneratedDtrReport::query()->create([
            'generated_by_user_id' => $processor->id,
            'scope_type' => 'employee',
            'division' => null,
            'section' => null,
            'batch_name' => 'APR-PORTAL',
            'start_date' => '2026-04-01',
            'end_date' => '2026-04-15',
            'employee_count' => 1,
            'filter_snapshot' => ['scope' => 'employee'],
            'report_data' => [
                'period' => [
                    'label' => 'Apr 01, 2026 to Apr 15, 2026',
                ],
            ],
            'generated_at' => now(),
        ]);

        $run = PayrollRun::query()->create([
            'generated_dtr_report_id' => $report->id,
            'processed_by_user_id' => $processor->id,
            'run_number' => 'PR-TEST-001',
            'batch_name' => 'APR-PORTAL',
            'status' => 'completed',
            'period_start' => '2026-04-01',
            'period_end' => '2026-04-15',
            'cutoff_key' => 'first_half',
            'employee_count' => 1,
            'gross_pay_total' => 1000,
            'deductions_total' => 100,
            'net_pay_total' => 900,
            'config_snapshot' => [],
            'summary' => [],
            'processed_at' => now(),
        ]);

        $item = $run->items()->create([
            'employee_id' => $employee->id,
            'employee_code' => $employee->employee_code,
            'employee_name' => $employee->full_name,
            'salary' => 22000,
            'daily_rate' => 846.15,
            'hourly_rate' => 105.77,
            'regular_pay' => 900,
            'overtime_pay' => 100,
            'holiday_pay' => 0,
            'gross_pay' => 1000,
            'deductions_total' => 100,
            'net_pay' => 900,
            'earnings_breakdown' => [],
            'dtr_summary' => [],
            'source_rows' => [],
        ]);

        $payslip = Payslip::query()->create([
            'payroll_run_id' => $run->id,
            'payroll_run_item_id' => $item->id,
            'employee_id' => $employee->id,
            'payslip_number' => 'PS-PORTAL-001',
            'issued_at' => now(),
            'payload' => [
                'period' => [
                    'label' => 'Apr 01, 2026 to Apr 15, 2026',
                ],
                'totals' => [
                    'gross_pay' => 1000,
                    'deductions_total' => 100,
                    'net_pay' => 900,
                ],
                'earnings' => [
                    'regular_pay' => 900,
                    'overtime_pay' => 100,
                    'holiday_pay' => 0,
                ],
                'deductions' => [],
                'attendance' => [
                    'summary' => [],
                ],
            ],
        ]);

        $detail = app(PayrollService::class)->portalPayslipDetail($user, $payslip);

        $this->assertSame($payslip->id, $detail['id']);
        $this->assertSame($employee->id, $detail['employee']['id']);
        $this->assertSame('PS-PORTAL-001', $detail['payslip_number']);
    }

    public function test_non_payroll_users_cannot_open_payroll_pages(): void
    {
        $user = User::factory()->create();
        $this->actingAs($user);

        $this->get('/payroll/run')->assertForbidden();
    }

    public function test_payroll_jobs_use_the_same_dtr_queue_flow(): void
    {
        $job = new ProcessPayrollRunJob(1, 1, []);

        $this->assertSame('redis', $job->connection);
        $this->assertSame('dtr', $job->queue);
    }

    public function test_it_marks_progress_failed_when_the_selected_dtr_batch_is_missing(): void
    {
        $admin = User::factory()->create();
        Role::firstOrCreate(['name' => 'Admin', 'guard_name' => 'web']);
        $admin->assignRole('Admin');

        $payload = [
            'request_token' => (string) Str::uuid(),
            'generated_dtr_report_id' => 999999,
            'batch_name' => 'Missing batch',
        ];

        $progress = app(PayrollService::class)->failCachedPayrollProgress(
            $admin,
            $payload,
            'The selected DTR batch could not be found.',
        );

        $this->assertNotNull($progress);
        $this->assertTrue((bool) $progress['finished']);
        $this->assertTrue((bool) $progress['failed']);
        $this->assertSame('failed', $progress['status']);
        $this->assertSame(100, $progress['percentage']);
        $this->assertSame(999999, $progress['dtr_report_id']);
        $this->assertSame('The selected DTR batch could not be found.', $progress['message']);
        $this->assertSame('idle', app(PayrollProgressTracker::class)->getCurrentForUser($admin->id)['status']);
    }

    public function test_portal_payslip_detail_blocks_other_employees(): void
    {
        $processor = User::factory()->create();
        $employee = Employee::query()->create([
            'employee_code' => 'EMP-PORTAL-002',
            'first_name' => 'Dana',
            'middle_name' => null,
            'last_name' => 'Lopez',
            'email' => 'dana@example.com',
            'phone' => null,
            'department' => 'Finance',
            'section' => 'Payroll',
            'position' => 'Associate',
            'employment_status' => 'active',
            'standard_timezone' => 'UTC',
            'hire_date' => '2025-03-10',
            'salary' => 24000,
            'address' => null,
            'notes' => null,
        ]);
        $otherEmployee = Employee::query()->create([
            'employee_code' => 'EMP-PORTAL-003',
            'first_name' => 'Rico',
            'middle_name' => null,
            'last_name' => 'Santos',
            'email' => 'rico@example.com',
            'phone' => null,
            'department' => 'Finance',
            'section' => 'Payroll',
            'position' => 'Associate',
            'employment_status' => 'active',
            'standard_timezone' => 'UTC',
            'hire_date' => '2025-03-11',
            'salary' => 24000,
            'address' => null,
            'notes' => null,
        ]);

        $user = User::factory()->create([
            'employee_id' => $employee->id,
        ]);
        $report = GeneratedDtrReport::query()->create([
            'generated_by_user_id' => $processor->id,
            'scope_type' => 'employee',
            'division' => null,
            'section' => null,
            'batch_name' => 'APR-PORTAL-2',
            'start_date' => '2026-04-01',
            'end_date' => '2026-04-15',
            'employee_count' => 1,
            'filter_snapshot' => ['scope' => 'employee'],
            'report_data' => [
                'period' => [
                    'label' => 'Apr 01, 2026 to Apr 15, 2026',
                ],
            ],
            'generated_at' => now(),
        ]);

        $run = PayrollRun::query()->create([
            'generated_dtr_report_id' => $report->id,
            'processed_by_user_id' => $processor->id,
            'run_number' => 'PR-TEST-002',
            'batch_name' => 'APR-PORTAL-2',
            'status' => 'completed',
            'period_start' => '2026-04-01',
            'period_end' => '2026-04-15',
            'cutoff_key' => 'first_half',
            'employee_count' => 1,
            'gross_pay_total' => 1000,
            'deductions_total' => 100,
            'net_pay_total' => 900,
            'config_snapshot' => [],
            'summary' => [],
            'processed_at' => now(),
        ]);

        $item = $run->items()->create([
            'employee_id' => $otherEmployee->id,
            'employee_code' => $otherEmployee->employee_code,
            'employee_name' => $otherEmployee->full_name,
            'salary' => 22000,
            'daily_rate' => 846.15,
            'hourly_rate' => 105.77,
            'regular_pay' => 900,
            'overtime_pay' => 100,
            'holiday_pay' => 0,
            'gross_pay' => 1000,
            'deductions_total' => 100,
            'net_pay' => 900,
            'earnings_breakdown' => [],
            'dtr_summary' => [],
            'source_rows' => [],
        ]);

        $payslip = Payslip::query()->create([
            'payroll_run_id' => $run->id,
            'payroll_run_item_id' => $item->id,
            'employee_id' => $otherEmployee->id,
            'payslip_number' => 'PS-PORTAL-002',
            'issued_at' => now(),
            'payload' => [
                'totals' => [
                    'net_pay' => 900,
                ],
            ],
        ]);

        $this->expectException(\Symfony\Component\HttpKernel\Exception\HttpException::class);

        app(PayrollService::class)->portalPayslipDetail($user, $payslip);
    }
}
