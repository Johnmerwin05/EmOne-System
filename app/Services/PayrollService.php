<?php

namespace App\Services;

use App\Events\PayrollCompleted;
use App\Events\PayrollProgressUpdated;
use App\Jobs\ProcessPayrollRunJob;
use App\Models\Employee;
use App\Models\GeneratedDtrReport;
use App\Models\PayrollDeductionConfig;
use App\Models\PayrollRun;
use App\Models\PayrollRunItem;
use App\Models\PayrollRunItemDeduction;
use App\Models\Payslip;
use App\Models\SystemSetting;
use App\Models\User;
use App\Support\RealtimePublisher;
use App\Support\PayrollProgressTracker;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Throwable;

class PayrollService
{
    protected const ACTIVE_STATUSES = ['queued', 'processing', 'progress', 'started'];
    protected const STALE_PROGRESS_MINUTES = 30;

    public function __construct(
        protected PayrollDeductionService $payrollDeductionService,
        protected PayrollProgressTracker $payrollProgressTracker,
        protected RealtimePublisher $realtimePublisher,
    ) {}

    public function authorizeAccess(User $user): void
    {
        if (! $user->canAccessPayrollManagement()) {
            throw new HttpException(403, 'You are not allowed to access payroll.');
        }
    }

    public function dashboard(User $user): array
    {
        $this->authorizeAccess($user);

        return [
            'dtr_batches' => $this->availableDtrBatches($user),
            'recent_runs' => $this->recentRuns($user),
            'current_progress' => $this->progress($user),
            'stats' => [
                'runs' => PayrollRun::query()->count(),
                'payslips' => Payslip::query()->count(),
                'mandatory_deductions' => PayrollDeductionConfig::query()->where('is_active', true)->count(),
            ],
        ];
    }

    public function availableDtrBatches(User $user): array
    {
        $this->authorizeAccess($user);

        return GeneratedDtrReport::query()
            ->latest('generated_at')
            ->limit(20)
            ->get()
            ->map(function (GeneratedDtrReport $report) {
                $reportData = is_array($report->report_data) ? $report->report_data : [];

                return [
                    'id' => $report->id,
                    'batch_name' => $report->batch_name ?: sprintf('DTR-%d', $report->id),
                    'period_label' => $reportData['period']['label'] ?? null,
                    'cutoff_key' => $reportData['period']['cutoff_key'] ?? null,
                    'employee_count' => (int) $report->employee_count,
                    'generated_at' => optional($report->generated_at)->toIso8601String(),
                ];
            })
            ->values()
            ->all();
    }

    public function recentRuns(User $user, int $limit = 10): array
    {
        $this->authorizeAccess($user);

        return PayrollRun::query()
            ->with(['dtrReport:id,batch_name', 'processedBy:id,name'])
            ->latest('created_at')
            ->limit($limit)
            ->get()
            ->map(fn (PayrollRun $run) => $this->serializeRun($run))
            ->values()
            ->all();
    }

    public function payslips(User $user, array $filters = []): array
    {
        $this->authorizeAccess($user);

        return $this->applyPayslipFilters(
            Payslip::query()
                ->with([
                    'employee:id,first_name,middle_name,last_name,employee_code,department,section,position',
                    'payrollRun:id,generated_dtr_report_id,run_number,batch_name,period_start,period_end,cutoff_key',
                    'payrollRunItem:id,payroll_run_id,employee_id,salary,daily_rate,hourly_rate,regular_pay,overtime_pay,holiday_pay,gross_pay,deductions_total,net_pay,earnings_breakdown,dtr_summary,source_rows',
                    'payrollRunItem.deductions:id,payroll_run_item_id,code,name,category,employee_share,employer_share,computation_meta',
                ])
                ->latest('created_at'),
            $filters,
        )
            ->limit(50)
            ->get()
            ->map(fn (Payslip $payslip) => $this->serializePayslip($payslip, true))
            ->values()
            ->all();
    }

    public function payslipDetail(User $user, Payslip $payslip): array
    {
        $this->authorizeAccess($user);

        return $this->serializePayslip(
            $payslip->loadMissing([
                'employee:id,first_name,middle_name,last_name,employee_code,department,section,position',
                'payrollRun:id,generated_dtr_report_id,run_number,batch_name,period_start,period_end,cutoff_key,processed_at,summary',
                'payrollRunItem:id,payroll_run_id,employee_id,salary,daily_rate,hourly_rate,regular_pay,overtime_pay,holiday_pay,gross_pay,deductions_total,net_pay,earnings_breakdown,dtr_summary,source_rows',
                'payrollRunItem.deductions:id,payroll_run_item_id,code,name,category,employee_share,employer_share,computation_meta',
            ]),
            true,
        );
    }

    public function portalPayslips(User $user, array $filters = []): array
    {
        return $this->applyPayslipFilters(
            $this->portalPayslipsQuery($user)
                ->with([
                    'employee:id,first_name,middle_name,last_name,employee_code,department,section,position',
                    'payrollRun:id,generated_dtr_report_id,run_number,batch_name,period_start,period_end,cutoff_key',
                    'payrollRunItem:id,payroll_run_id,employee_id,salary,daily_rate,hourly_rate,regular_pay,overtime_pay,holiday_pay,gross_pay,deductions_total,net_pay,earnings_breakdown,dtr_summary,source_rows',
                    'payrollRunItem.deductions:id,payroll_run_item_id,code,name,category,employee_share,employer_share,computation_meta',
                ])
                ->latest('created_at'),
            $filters,
        )
            ->limit(max(1, min((int) ($filters['limit'] ?? 20), 50)))
            ->get()
            ->map(fn (Payslip $payslip) => $this->serializePayslip($payslip, true))
            ->values()
            ->all();
    }

    public function portalPayslipDetail(User $user, Payslip $payslip): array
    {
        if (! $this->canUserViewPayslip($user, $payslip)) {
            throw new HttpException(403, 'You are not allowed to view this payslip.');
        }

        return $this->serializePayslip(
            $payslip->loadMissing([
                'employee:id,first_name,middle_name,last_name,employee_code,department,section,position',
                'payrollRun:id,generated_dtr_report_id,run_number,batch_name,period_start,period_end,cutoff_key,processed_at,summary',
                'payrollRunItem:id,payroll_run_id,employee_id,salary,daily_rate,hourly_rate,regular_pay,overtime_pay,holiday_pay,gross_pay,deductions_total,net_pay,earnings_breakdown,dtr_summary,source_rows',
                'payrollRunItem.deductions:id,payroll_run_item_id,code,name,category,employee_share,employer_share,computation_meta',
            ]),
            true,
        );
    }

    public function portalPayslipFilterOptions(User $user): array
    {
        $runs = $this->portalPayslipsQuery($user)
            ->with(['payrollRun:id,run_number,batch_name,period_start,period_end,cutoff_key'])
            ->get()
            ->pluck('payrollRun')
            ->filter()
            ->unique('id')
            ->sortByDesc(fn (PayrollRun $run) => optional($run->period_end)->format('Y-m-d') ?? '')
            ->values()
            ->map(fn (PayrollRun $run) => [
                'id' => $run->id,
                'run_number' => $run->run_number,
                'batch_name' => $run->batch_name,
                'period_start' => optional($run->period_start)->format('Y-m-d'),
                'period_end' => optional($run->period_end)->format('Y-m-d'),
                'cutoff_key' => $run->cutoff_key,
                'label' => trim(implode(' - ', array_filter([
                    $run->run_number,
                    $run->batch_name,
                ]))),
            ])
            ->all();

        return [
            'runs' => $runs,
            'can_view_all' => $user->isAdminLike(),
        ];
    }

    public function deductionConfigs(User $user): array
    {
        $this->authorizeAccess($user);

        return PayrollDeductionConfig::query()
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get()
            ->map(fn (PayrollDeductionConfig $config) => [
                'id' => $config->id,
                'code' => $config->code,
                'name' => $config->name,
                'category' => $config->category,
                'calculation_type' => $config->calculation_type,
                'is_active' => $config->is_active,
                'sort_order' => $config->sort_order,
                'rules' => $config->rules ?? [],
            ])
            ->values()
            ->all();
    }

    public function updateDeductionConfig(User $user, PayrollDeductionConfig $config, array $payload): array
    {
        $this->authorizeAccess($user);

        $config->fill([
            'name' => $payload['name'],
            'category' => $payload['category'],
            'calculation_type' => $payload['calculation_type'],
            'is_active' => (bool) $payload['is_active'],
            'sort_order' => (int) $payload['sort_order'],
            'rules' => $payload['rules'],
        ])->save();

        return [
            'id' => $config->id,
            'code' => $config->code,
            'name' => $config->name,
            'category' => $config->category,
            'calculation_type' => $config->calculation_type,
            'is_active' => $config->is_active,
            'sort_order' => $config->sort_order,
            'rules' => $config->rules ?? [],
        ];
    }

    public function queuePayrollRun(User $user, array $payload): array
    {
        $this->authorizeAccess($user);
        $this->assertNoActiveProcess($user);

        $dtrReport = GeneratedDtrReport::query()->findOrFail((int) $payload['generated_dtr_report_id']);
        $batchName = $dtrReport->batch_name ?: sprintf('DTR-%d', $dtrReport->id);
        $requestToken = (string) ($payload['request_token'] ?? Str::uuid());

        $state = $this->updateProgress(
            $user,
            requestToken: $requestToken,
            dtrReportId: $dtrReport->id,
            batchName: $batchName,
            payrollRunId: null,
            percentage: 0,
            finished: false,
            failed: false,
            status: 'queued',
            message: 'Payroll processing was added to the queue.',
        );

        ProcessPayrollRunJob::dispatch($user->id, $dtrReport->id, [
            ...$payload,
            'request_token' => $requestToken,
        ]);

        return $state;
    }

    public function progress(User $user): array
    {
        $this->authorizeAccess($user);

        $state = $this->payrollProgressTracker->getCurrentForUser($user->id);

        if ($this->isStaleState($state)) {
            $this->payrollProgressTracker->clearCurrentForUser(
                $user->id,
                isset($state['request_token']) ? (string) $state['request_token'] : null,
            );

            return $this->payrollProgressTracker->getCurrentForUser($user->id);
        }

        return $state;
    }

    public function failCachedPayrollProgress(
        User $user,
        array $payload = [],
        ?string $message = null,
    ): array {
        $this->authorizeAccess($user);

        $requestToken = (string) ($payload['request_token'] ?? Str::uuid());
        $dtrReportId = isset($payload['generated_dtr_report_id'])
            ? (int) $payload['generated_dtr_report_id']
            : null;

        return $this->failProgress(
            $user,
            $requestToken,
            $dtrReportId,
            $payload['batch_name'] ?? null,
            $message ?: 'The payroll request could not be completed.',
        );
    }

    public function processQueuedPayrollRun(User $user, GeneratedDtrReport $dtrReport, array $payload): array
    {
        $this->authorizeAccess($user);

        $requestToken = (string) ($payload['request_token'] ?? Str::uuid());
        $batchName = $dtrReport->batch_name ?: sprintf('DTR-%d', $dtrReport->id);
        $reportData = is_array($dtrReport->report_data) ? $dtrReport->report_data : [];
        $employeeRows = collect($reportData['employees'] ?? []);

        if ($employeeRows->isEmpty()) {
            $this->failProgress(
                $user,
                $requestToken,
                $dtrReport->id,
                $batchName,
                'The selected DTR batch does not have employee rows to process.',
            );

            return [];
        }

        $settings = SystemSetting::current()->holiday_pay_rules ?? SystemSetting::defaultHolidayPayRules();
        $basicHoursPerDay = max((int) data_get($settings, 'meta.basic_hours_per_day', 8), 1);
        $dailyRateDivisor = max((float) data_get($settings, 'meta.daily_rate_divisor', 26), 1);
        $ordinaryOtMultiplier = 1.25;
        $restDayMultiplier = 1.30;
        $restDayOtMultiplier = 1.69;
        $cutoffKey = (string) ($reportData['period']['cutoff_key'] ?? 'custom');
        $employees = Employee::query()
            ->whereIn('id', $employeeRows->pluck('employee.id')->filter()->map(fn ($id) => (int) $id)->all())
            ->get()
            ->keyBy('id');
        $runNumber = $this->generateRunNumber();

        $this->updateProgress(
            $user,
            requestToken: $requestToken,
            dtrReportId: $dtrReport->id,
            batchName: $batchName,
            payrollRunId: null,
            percentage: 5,
            finished: false,
            failed: false,
            status: 'processing',
            message: 'Payroll processing started.',
        );

        $processed = 0;
        $total = max($employeeRows->count(), 1);

        try {
            $run = DB::transaction(function () use (
                $user,
                $dtrReport,
                $employeeRows,
                $employees,
                $runNumber,
                $batchName,
                $dailyRateDivisor,
                $basicHoursPerDay,
                $ordinaryOtMultiplier,
                $restDayMultiplier,
                $restDayOtMultiplier,
                $cutoffKey,
                &$processed,
                $total,
                $requestToken,
            ) {
            $run = PayrollRun::query()->create([
                'generated_dtr_report_id' => $dtrReport->id,
                'processed_by_user_id' => $user->id,
                'run_number' => $runNumber,
                'batch_name' => $batchName,
                'status' => 'processing',
                'period_start' => optional($dtrReport->start_date)->format('Y-m-d'),
                'period_end' => optional($dtrReport->end_date)->format('Y-m-d'),
                'cutoff_key' => $cutoffKey,
                'employee_count' => $employeeRows->count(),
                'config_snapshot' => [
                    'salary_divisor' => $dailyRateDivisor,
                    'basic_hours_per_day' => $basicHoursPerDay,
                    'ordinary_overtime_multiplier' => $ordinaryOtMultiplier,
                    'rest_day_multiplier' => $restDayMultiplier,
                    'rest_day_overtime_multiplier' => $restDayOtMultiplier,
                    'deductions' => $this->deductionConfigs($user),
                ],
                'summary' => [
                    'period_label' => $dtrReport->report_data['period']['label'] ?? null,
                    'dtr_batch_name' => $batchName,
                ],
            ]);

            $grossTotal = 0.0;
            $deductionsTotal = 0.0;
            $netTotal = 0.0;
            $payslipCount = 0;

            foreach ($employeeRows as $employeeRow) {
                $employeeData = $employeeRow['employee'] ?? [];
                $employeeId = (int) ($employeeData['id'] ?? 0);
                $employee = $employees->get($employeeId);

                if (! $employee) {
                    continue;
                }

                $salary = round((float) ($employee->salary ?? 0), 2);
                $dailyRate = round($salary / $dailyRateDivisor, 2);
                $hourlyRate = round($dailyRate / $basicHoursPerDay, 2);
                $sourceRows = collect($employeeRow['rows'] ?? []);

                $regularPay = round((float) $sourceRows->sum(function (array $row) use ($hourlyRate, $restDayMultiplier) {
                    $regularMinutes = (int) ($row['regular_minutes'] ?? 0);

                    if ($regularMinutes <= 0) {
                        return 0;
                    }

                    if (filled($row['holiday_code'] ?? null)) {
                        return 0;
                    }

                    $multiplier = ! empty($row['rest_day_flag']) ? $restDayMultiplier : 1;

                    return ($hourlyRate * ($regularMinutes / 60)) * $multiplier;
                }), 2);

                $overtimePay = round((float) $sourceRows->sum(function (array $row) use ($hourlyRate, $ordinaryOtMultiplier, $restDayOtMultiplier) {
                    $overtimeMinutes = (int) ($row['overtime_minutes'] ?? 0);

                    if ($overtimeMinutes <= 0 || filled($row['holiday_code'] ?? null)) {
                        return 0;
                    }

                    $multiplier = ! empty($row['rest_day_flag']) ? $restDayOtMultiplier : $ordinaryOtMultiplier;

                    return ($hourlyRate * ($overtimeMinutes / 60)) * $multiplier;
                }), 2);

                $holidayPay = round((float) $sourceRows->sum(function (array $row) {
                    return (float) ($row['holiday_pay_amount'] ?? 0) + (float) ($row['holiday_overtime_amount'] ?? 0);
                }), 2);
                $grossPay = round($regularPay + $overtimePay + $holidayPay, 2);

                $deductions = $this->payrollDeductionService->computeForSalary($salary, $cutoffKey);
                $deductionsEmployeeShare = round((float) collect($deductions)->sum('employee_share'), 2);
                $netPay = round(max($grossPay - $deductionsEmployeeShare, 0), 2);

                $item = PayrollRunItem::query()->create([
                    'payroll_run_id' => $run->id,
                    'employee_id' => $employee->id,
                    'employee_code' => $employee->employee_code,
                    'employee_name' => $employee->full_name,
                    'salary' => $salary,
                    'daily_rate' => $dailyRate,
                    'hourly_rate' => $hourlyRate,
                    'regular_pay' => $regularPay,
                    'overtime_pay' => $overtimePay,
                    'holiday_pay' => $holidayPay,
                    'gross_pay' => $grossPay,
                    'deductions_total' => $deductionsEmployeeShare,
                    'net_pay' => $netPay,
                    'earnings_breakdown' => [
                        'regular_pay' => $regularPay,
                        'overtime_pay' => $overtimePay,
                        'holiday_pay' => $holidayPay,
                    ],
                    'dtr_summary' => $employeeRow['summary'] ?? [],
                    'source_rows' => $sourceRows->all(),
                ]);

                foreach ($deductions as $deduction) {
                    PayrollRunItemDeduction::query()->create([
                        'payroll_run_item_id' => $item->id,
                        'payroll_deduction_config_id' => $deduction['config_id'] ?? null,
                        'code' => $deduction['code'],
                        'name' => $deduction['name'],
                        'category' => $deduction['category'],
                        'employee_share' => $deduction['employee_share'],
                        'employer_share' => $deduction['employer_share'],
                        'computation_meta' => $deduction['meta'] ?? [],
                    ]);
                }

                Payslip::query()->create([
                    'payroll_run_id' => $run->id,
                    'payroll_run_item_id' => $item->id,
                    'employee_id' => $employee->id,
                    'payslip_number' => $this->generatePayslipNumber($run, $employee),
                    'issued_at' => now(),
                    'payload' => [
                        'employee' => [
                            'id' => $employee->id,
                            'employee_code' => $employee->employee_code,
                            'full_name' => $employee->full_name,
                            'department' => $employee->department,
                            'section' => $employee->section,
                            'position' => $employee->position,
                        ],
                        'period' => [
                            'start_date' => optional($run->period_start)->format('Y-m-d'),
                            'end_date' => optional($run->period_end)->format('Y-m-d'),
                            'cutoff_key' => $run->cutoff_key,
                            'label' => $dtrReport->report_data['period']['label'] ?? null,
                        ],
                        'earnings' => [
                            'regular_pay' => $regularPay,
                            'overtime_pay' => $overtimePay,
                            'holiday_pay' => $holidayPay,
                            'gross_pay' => $grossPay,
                        ],
                        'deductions' => collect($deductions)->map(fn (array $deduction) => [
                            'code' => $deduction['code'],
                            'name' => $deduction['name'],
                            'employee_share' => $deduction['employee_share'],
                            'employer_share' => $deduction['employer_share'],
                            'meta' => $deduction['meta'] ?? [],
                        ])->all(),
                        'totals' => [
                            'gross_pay' => $grossPay,
                            'deductions_total' => $deductionsEmployeeShare,
                            'net_pay' => $netPay,
                        ],
                        'attendance' => [
                            'summary' => $employeeRow['summary'] ?? [],
                        ],
                    ],
                ]);

                $grossTotal += $grossPay;
                $deductionsTotal += $deductionsEmployeeShare;
                $netTotal += $netPay;
                $payslipCount++;
                $processed++;

                $this->updateProgress(
                    $user,
                    requestToken: $requestToken,
                    dtrReportId: $dtrReport->id,
                    batchName: $batchName,
                    payrollRunId: $run->id,
                    percentage: min(95, (int) floor(($processed / $total) * 90) + 5),
                    finished: false,
                    failed: false,
                    status: 'progress',
                    message: sprintf('Processed %d of %d payroll employees.', $processed, $total),
                );
            }

            $run->forceFill([
                'status' => 'completed',
                'gross_pay_total' => round($grossTotal, 2),
                'deductions_total' => round($deductionsTotal, 2),
                'net_pay_total' => round($netTotal, 2),
                'processed_at' => now(),
                'summary' => [
                    ...($run->summary ?? []),
                    'payslip_count' => $payslipCount,
                ],
            ])->save();

            return $run->fresh(['items.deductions', 'payslips', 'processedBy:id,name', 'dtrReport:id,batch_name']);
            });
        } catch (Throwable $exception) {
            $this->failProgress(
                $user,
                $requestToken,
                $dtrReport->id,
                $batchName,
                'Payroll processing stopped before completion.',
            );

            throw $exception;
        }

        $this->updateProgress(
            $user,
            requestToken: $requestToken,
            dtrReportId: $dtrReport->id,
            batchName: $batchName,
            payrollRunId: $run->id,
            percentage: 100,
            finished: true,
            failed: false,
            status: 'completed',
            message: 'Payroll processing completed and payslips were generated.',
        );

        $this->realtimePublisher->notifyUsers(
            collect([$user]),
            'Payroll run completed',
            sprintf('Payroll run %s finished successfully.', $run->run_number),
            '/payroll/payslips',
            'payroll',
            [
                'payroll_run_id' => $run->id,
                'generated_dtr_report_id' => $dtrReport->id,
            ],
        );

        return $this->serializeRun($run);
    }

    public function failQueuedPayrollRun(
        User $user,
        GeneratedDtrReport $dtrReport,
        array $payload,
        ?string $message = null,
    ): void {
        $this->authorizeAccess($user);

        $this->failProgress(
            $user,
            (string) ($payload['request_token'] ?? Str::uuid()),
            $dtrReport->id,
            $dtrReport->batch_name ?: sprintf('DTR-%d', $dtrReport->id),
            $message ?: 'Payroll processing failed.',
        );
    }

    protected function updateProgress(
        User $user,
        string $requestToken,
        ?int $dtrReportId,
        ?string $batchName,
        ?int $payrollRunId,
        int $percentage,
        bool $finished,
        bool $failed,
        string $status,
        ?string $message,
    ): array {
        $state = $this->payrollProgressTracker->update($user->id, $requestToken, [
            'dtr_report_id' => $dtrReportId,
            'batch_name' => $batchName,
            'payroll_run_id' => $payrollRunId,
            'percentage' => $percentage,
            'finished' => $finished,
            'failed' => $failed,
            'status' => $status,
            'message' => $message,
        ]);

        try {
            if ($finished) {
                broadcast(new PayrollCompleted(
                    userId: $user->id,
                    requestToken: $requestToken,
                    payrollRunId: $payrollRunId,
                    dtrReportId: $dtrReportId,
                    batchName: $batchName,
                    message: $message,
                    failed: $failed,
                ));
            } else {
                broadcast(new PayrollProgressUpdated(
                    userId: $user->id,
                    requestToken: $requestToken,
                    payrollRunId: $payrollRunId,
                    dtrReportId: $dtrReportId,
                    batchName: $batchName,
                    percentage: $percentage,
                    message: $message,
                    status: $status,
                ));
            }
        } catch (Throwable $exception) {
            Log::warning('Payroll progress broadcast skipped because the broadcast server is unavailable.', [
                'connection' => config('broadcasting.default'),
                'message' => $exception->getMessage(),
            ]);
        }

        if ($finished) {
            $this->payrollProgressTracker->clearCurrentForUser($user->id, $requestToken);
        }

        return $state;
    }

    protected function failProgress(
        User $user,
        string $requestToken,
        ?int $dtrReportId,
        ?string $batchName,
        string $message,
    ): array {
        return $this->updateProgress(
            $user,
            requestToken: $requestToken,
            dtrReportId: $dtrReportId,
            batchName: $batchName,
            payrollRunId: null,
            percentage: 100,
            finished: true,
            failed: true,
            status: 'failed',
            message: $message,
        );
    }

    protected function serializeRun(PayrollRun $run): array
    {
        return [
            'id' => $run->id,
            'run_number' => $run->run_number,
            'batch_name' => $run->batch_name,
            'status' => $run->status,
            'period_start' => optional($run->period_start)->format('Y-m-d'),
            'period_end' => optional($run->period_end)->format('Y-m-d'),
            'cutoff_key' => $run->cutoff_key,
            'employee_count' => (int) $run->employee_count,
            'gross_pay_total' => (float) $run->gross_pay_total,
            'deductions_total' => (float) $run->deductions_total,
            'net_pay_total' => (float) $run->net_pay_total,
            'processed_at' => optional($run->processed_at)->toIso8601String(),
            'created_at' => optional($run->created_at)->toIso8601String(),
            'processed_by' => $run->processedBy?->name,
            'dtr_report' => [
                'id' => $run->generated_dtr_report_id,
                'batch_name' => $run->dtrReport?->batch_name,
            ],
        ];
    }

    protected function serializePayslip(Payslip $payslip): array
    {
        $payload = $payslip->payload ?? [];
        $runItem = $payslip->payrollRunItem;
        $deductions = collect($payload['deductions'] ?? []);

        if ($deductions->isEmpty() && $runItem?->relationLoaded('deductions')) {
            $deductions = $runItem->deductions->map(fn (PayrollRunItemDeduction $deduction) => [
                'code' => $deduction->code,
                'name' => $deduction->name,
                'category' => $deduction->category,
                'employee_share' => (float) $deduction->employee_share,
                'employer_share' => (float) $deduction->employer_share,
                'meta' => $deduction->computation_meta ?? [],
            ]);
        }

        return [
            'id' => $payslip->id,
            'payslip_number' => $payslip->payslip_number,
            'issued_at' => optional($payslip->issued_at)->toIso8601String(),
            'created_at' => optional($payslip->created_at)->toIso8601String(),
            'employee' => [
                'id' => $payslip->employee?->id,
                'employee_code' => $payslip->employee?->employee_code,
                'full_name' => $payslip->employee?->full_name,
                'department' => $payslip->employee?->department ?? data_get($payload, 'employee.department'),
                'section' => $payslip->employee?->section ?? data_get($payload, 'employee.section'),
                'position' => $payslip->employee?->position ?? data_get($payload, 'employee.position'),
            ],
            'run' => [
                'id' => $payslip->payrollRun?->id,
                'generated_dtr_report_id' => $payslip->payrollRun?->generated_dtr_report_id,
                'run_number' => $payslip->payrollRun?->run_number,
                'batch_name' => $payslip->payrollRun?->batch_name,
                'period_start' => optional($payslip->payrollRun?->period_start)->format('Y-m-d'),
                'period_end' => optional($payslip->payrollRun?->period_end)->format('Y-m-d'),
                'cutoff_key' => $payslip->payrollRun?->cutoff_key,
                'processed_at' => optional($payslip->payrollRun?->processed_at)->toIso8601String(),
            ],
            'period_label' => data_get($payload, 'period.label'),
            'payload' => [
                ...$payload,
                'deductions' => $deductions->values()->all(),
            ],
            'item' => [
                'salary' => $runItem ? (float) $runItem->salary : (float) data_get($payload, 'salary', 0),
                'daily_rate' => $runItem ? (float) $runItem->daily_rate : null,
                'hourly_rate' => $runItem ? (float) $runItem->hourly_rate : null,
                'regular_pay' => $runItem ? (float) $runItem->regular_pay : (float) data_get($payload, 'earnings.regular_pay', 0),
                'overtime_pay' => $runItem ? (float) $runItem->overtime_pay : (float) data_get($payload, 'earnings.overtime_pay', 0),
                'holiday_pay' => $runItem ? (float) $runItem->holiday_pay : (float) data_get($payload, 'earnings.holiday_pay', 0),
                'gross_pay' => $runItem ? (float) $runItem->gross_pay : (float) data_get($payload, 'totals.gross_pay', 0),
                'deductions_total' => $runItem ? (float) $runItem->deductions_total : (float) data_get($payload, 'totals.deductions_total', 0),
                'net_pay' => $runItem ? (float) $runItem->net_pay : (float) data_get($payload, 'totals.net_pay', 0),
                'earnings_breakdown' => $runItem->earnings_breakdown ?? data_get($payload, 'earnings', []),
                'dtr_summary' => $runItem->dtr_summary ?? data_get($payload, 'attendance.summary', []),
                'source_rows' => $runItem->source_rows ?? [],
            ],
        ];
    }

    protected function applyPayslipFilters(Builder $query, array $filters = []): Builder
    {
        if (filled($filters['payroll_run_id'] ?? null)) {
            $query->where('payroll_run_id', (int) $filters['payroll_run_id']);
        }

        if (filled($filters['search'] ?? null)) {
            $term = trim((string) $filters['search']);

            $query->where(function (Builder $builder) use ($term) {
                $builder
                    ->where('payslip_number', 'like', "%{$term}%")
                    ->orWhereHas('employee', function (Builder $employeeQuery) use ($term) {
                        $employeeQuery
                            ->where('employee_code', 'like', "%{$term}%")
                            ->orWhere('first_name', 'like', "%{$term}%")
                            ->orWhere('middle_name', 'like', "%{$term}%")
                            ->orWhere('last_name', 'like', "%{$term}%");
                    });
            });
        }

        return $query;
    }

    protected function portalPayslipsQuery(User $user): Builder
    {
        $query = Payslip::query();

        if ($user->isAdminLike()) {
            return $query;
        }

        if (! $user->employee_id) {
            return $query->whereRaw('1 = 0');
        }

        return $query->where('employee_id', $user->employee_id);
    }

    protected function canUserViewPayslip(User $user, Payslip $payslip): bool
    {
        return $user->isAdminLike()
            || ((int) $user->employee_id > 0 && (int) $payslip->employee_id === (int) $user->employee_id);
    }

    protected function assertNoActiveProcess(User $user): void
    {
        $state = $this->progress($user);

        if (in_array((string) ($state['status'] ?? ''), self::ACTIVE_STATUSES, true)
            && ! (bool) ($state['finished'] ?? false)) {
            throw new HttpException(422, 'A payroll process is already running. Wait for it to finish before starting another.');
        }
    }

    protected function isStaleState(array $state): bool
    {
        if (($state['status'] ?? 'idle') === 'idle' || ! filled($state['updated_at'] ?? null)) {
            return false;
        }

        return CarbonImmutable::parse((string) $state['updated_at'])
            ->lessThan(CarbonImmutable::now()->subMinutes(self::STALE_PROGRESS_MINUTES));
    }

    protected function generateRunNumber(): string
    {
        return 'PR-'.now()->format('Ymd-His').'-'.Str::upper(Str::random(4));
    }

    protected function generatePayslipNumber(PayrollRun $run, Employee $employee): string
    {
        return sprintf(
            'PS-%s-%s-%d',
            now()->format('YmdHis'),
            preg_replace('/[^A-Z0-9]/', '', Str::upper($employee->employee_code ?? 'EMP')),
            $run->id,
        );
    }
}
