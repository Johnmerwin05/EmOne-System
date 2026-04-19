<?php

namespace App\Services;

use App\Events\DtrCompleted;
use App\Events\DtrProgressUpdated;
use App\Jobs\ProcessDtrCalculationJob;
use App\Models\AttendanceLog;
use App\Models\Employee;
use App\Models\GeneratedDtrReport;
use App\Models\GeneratedDtrReportRecipient;
use App\Models\User;
use App\Support\DtrProgressTracker;
use App\Support\RealtimePublisher;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Throwable;

class AttendanceManagementService
{
    protected const ACTIVE_DTR_STATUSES = ['queued', 'processing', 'progress', 'started'];
    protected const STALE_DTR_PROGRESS_MINUTES = 15;

    public function __construct(
        protected AttendanceReportService $attendanceReportService,
        protected RealtimePublisher $realtimePublisher,
        protected DtrProgressTracker $dtrProgressTracker,
    ) {}

    public function authorizeManagementAccess(User $user): void
    {
        if (! $user->canAccessAttendanceManagement()) {
            throw new HttpException(403, 'You are not allowed to access attendance management.');
        }
    }

    public function managementOptions(User $user): array
    {
        $this->authorizeManagementAccess($user);
        $version = (int) Cache::get('attendance-management:options:version', 1);

        return Cache::remember(
            'attendance-management:options:'.md5(json_encode([$user->id, $version])),
            now()->addMinutes(10),
            function () {
                $employees = Employee::query()
                    ->with('user.roles')
                    ->orderBy('department')
                    ->orderBy('section')
                    ->orderBy('last_name')
                    ->orderBy('first_name')
                    ->get();

                return [
                    'scopes' => [
                        ['value' => 'all', 'label' => 'All employees'],
                        ['value' => 'division', 'label' => 'Division'],
                        ['value' => 'section', 'label' => 'Section'],
                    ],
                    'divisions' => $employees
                        ->pluck('department')
                        ->filter()
                        ->unique()
                        ->sort()
                        ->values()
                        ->all(),
                    'sections' => $employees
                        ->map(fn (Employee $employee) => [
                            'division' => $employee->department,
                            'name' => $employee->section,
                        ])
                        ->filter(fn (array $item) => filled($item['name']))
                        ->unique(fn (array $item) => implode('|', [$item['division'], $item['name']]))
                        ->values()
                        ->all(),
                    'employees' => $employees
                        ->map(fn (Employee $employee) => $this->serializeEmployeeOption($employee))
                        ->values()
                        ->all(),
                    'reference_month_options' => collect(range(0, 11))
                        ->map(function (int $offset) {
                            $month = CarbonImmutable::now()->startOfMonth()->subMonths($offset);

                            return [
                                'value' => $month->format('Y-m'),
                                'label' => $month->format('F Y'),
                            ];
                        })
                        ->values()
                        ->all(),
                    'default_reference_month' => CarbonImmutable::now()->startOfMonth()->format('Y-m'),
                ];
            }
        );
    }

    public function queueStoredReportGeneration(User $user, array $filters): array
    {
        $this->authorizeManagementAccess($user);
        $this->assertNoActiveDtrProcess($user);

        if (! filled($filters['batch_name'] ?? null)) {
            throw ValidationException::withMessages([
                'batch_name' => ['Enter a batch name before generating the DTR.'],
            ]);
        }

        $normalizedFilters = $this->normalizeGenerationFilters($filters);
        $batchName = filled($filters['batch_name'] ?? null)
            ? trim((string) $filters['batch_name'])
            : null;
        $realtimeContext = $this->buildDtrRealtimeContext(
            action: 'generate',
            filters: $filters,
            batchName: $batchName,
            periodLabel: $this->formatRealtimePeriodSummary($normalizedFilters['periods']),
        );

        $this->updateDtrProgress(
            $user,
            $realtimeContext,
            percentage: 0,
            finished: false,
            message: 'DTR calculation was added to the queue.',
            failed: false,
            status: 'queued',
        );

        ProcessDtrCalculationJob::dispatch($user->id, 'generate', $filters);

        return [
            'queued' => true,
            'request_token' => $realtimeContext['request_token'],
            'action' => 'generate',
            'period_label' => $realtimeContext['period_label'],
        ];
    }

    public function queueStoredReportRecalculation(User $user, GeneratedDtrReport $report, array $context = []): array
    {
        $this->authorizeManagementAccess($user);
        $this->assertNoActiveDtrProcess($user);
        $filters = $report->filter_snapshot ?? [];

        if (! is_array($filters) || $filters === []) {
            throw ValidationException::withMessages([
                'report' => ['This calculated DTR does not have a reusable calculation snapshot.'],
            ]);
        }

        $normalizedFilters = $this->normalizeGenerationFilters([
            ...$filters,
            ...$context,
            'batch_name' => $report->batch_name,
        ]);
        $realtimeContext = $this->buildDtrRealtimeContext(
            action: 'recalculate',
            filters: [...$filters, ...$context],
            batchName: $report->batch_name,
            periodLabel: $report->report_data['period']['label'] ?? $this->formatRealtimePeriodSummary($normalizedFilters['periods']),
            reportId: $report->id,
        );

        $this->updateDtrProgress(
            $user,
            $realtimeContext,
            percentage: 0,
            finished: false,
            message: 'DTR recalculation was added to the queue.',
            failed: false,
            status: 'queued',
        );

        ProcessDtrCalculationJob::dispatch($user->id, 'recalculate', $context, $report->id);

        return [
            'queued' => true,
            'request_token' => $realtimeContext['request_token'],
            'action' => 'recalculate',
            'report_id' => $report->id,
            'period_label' => $realtimeContext['period_label'],
        ];
    }

    public function attendanceLogs(User $user, array $filters): array
    {
        $this->authorizeManagementAccess($user);

        $normalizedFilters = [
            'search' => trim((string) ($filters['search'] ?? '')),
            'division' => trim((string) ($filters['division'] ?? '')),
            'section' => trim((string) ($filters['section'] ?? '')),
            'status' => trim((string) ($filters['status'] ?? '')),
            'employee_id' => (int) ($filters['employee_id'] ?? 0),
            'start_date' => $filters['start_date'] ?? null,
            'end_date' => $filters['end_date'] ?? null,
        ];
        $perPage = max(5, min(50, (int) ($filters['per_page'] ?? 10)));
        $page = max(1, (int) ($filters['page'] ?? 1));
        $version = (int) Cache::get('attendance-management:logs:version', 1);

        return Cache::remember(
            'attendance-management:logs:'.md5(json_encode([$normalizedFilters, $perPage, $page, $version])),
            now()->addMinutes(5),
            function () use ($normalizedFilters, $perPage, $page, $user) {
                $query = AttendanceLog::query()
                    ->with(['employee:id,employee_code,first_name,middle_name,last_name,department,section,position', 'user:id,name'])
                    ->join('employees', 'employees.id', '=', 'attendance_logs.employee_id')
                    ->select('attendance_logs.*')
                    ->when(
                        $normalizedFilters['search'] !== '',
                        function (Builder $builder) use ($normalizedFilters) {
                            $term = $normalizedFilters['search'];

                            $builder->where(function (Builder $query) use ($term) {
                                $query
                                    ->where('employees.employee_code', 'like', "%{$term}%")
                                    ->orWhere('employees.first_name', 'like', "%{$term}%")
                                    ->orWhere('employees.middle_name', 'like', "%{$term}%")
                                    ->orWhere('employees.last_name', 'like', "%{$term}%");
                            });
                        }
                    )
                    ->when($normalizedFilters['division'] !== '', fn (Builder $builder) => $builder->where('employees.department', $normalizedFilters['division']))
                    ->when($normalizedFilters['section'] !== '', fn (Builder $builder) => $builder->where('employees.section', $normalizedFilters['section']))
                    ->when($normalizedFilters['employee_id'] > 0, fn (Builder $builder) => $builder->where('attendance_logs.employee_id', $normalizedFilters['employee_id']))
                    ->when($normalizedFilters['status'] === 'active', fn (Builder $builder) => $builder->whereNull('attendance_logs.clock_out_at'))
                    ->when($normalizedFilters['status'] === 'completed', fn (Builder $builder) => $builder->whereNotNull('attendance_logs.clock_out_at'))
                    ->when($normalizedFilters['start_date'], fn (Builder $builder) => $builder->whereDate('attendance_logs.attendance_date', '>=', $normalizedFilters['start_date']))
                    ->when($normalizedFilters['end_date'], fn (Builder $builder) => $builder->whereDate('attendance_logs.attendance_date', '<=', $normalizedFilters['end_date']));

                $logs = (clone $query)
                    ->orderByDesc('attendance_logs.attendance_date')
                    ->orderByDesc('attendance_logs.clock_in_at')
                    ->paginate($perPage, ['attendance_logs.*'], 'page', $page);

                return [
                    'data' => $logs->getCollection()
                        ->map(fn (AttendanceLog $log) => $this->serializeAttendanceLog($log))
                        ->values()
                        ->all(),
                    'meta' => [
                        'current_page' => $logs->currentPage(),
                        'last_page' => $logs->lastPage(),
                        'per_page' => $logs->perPage(),
                        'total' => $logs->total(),
                        'from' => $logs->firstItem(),
                        'to' => $logs->lastItem(),
                    ],
                    'filters' => $normalizedFilters,
                    'options' => $this->managementOptions($user),
                ];
            }
        );
    }

    public function dtrProgress(User $user): array
    {
        $this->authorizeManagementAccess($user);

        $state = $this->dtrProgressTracker->getCurrentForUser($user->id);

        if ($this->isStaleDtrState($state)) {
            $this->dtrProgressTracker->clearCurrentForUser(
                $user->id,
                isset($state['request_token']) ? (string) $state['request_token'] : null,
            );

            return $this->dtrProgressTracker->getCurrentForUser($user->id);
        }

        return $state;
    }

    public function hasActiveDtrProcess(User $user): bool
    {
        $state = $this->dtrProgress($user);

        return $this->isActiveDtrState($state);
    }

    public function processQueuedDtrCalculation(
        User $user,
        string $action,
        array $payload,
        ?GeneratedDtrReport $report = null,
    ): array {
        $realtimeContext = $this->buildQueuedRealtimeContext($action, $payload, $report);
        $currentState = $this->dtrProgressTracker->getByRequestToken((string) $realtimeContext['request_token']);

        if (($currentState['status'] ?? null) === 'completed') {
            return [
                'reports' => [],
                'generated_count' => 0,
            ];
        }

        $this->updateDtrProgress(
            $user,
            $realtimeContext,
            percentage: 0,
            finished: false,
            message: $action === 'recalculate'
                ? 'Starting the DTR recalculation.'
                : 'Starting the DTR calculation.',
            failed: false,
            status: 'processing',
        );

        return $action === 'recalculate' && $report
            ? $this->recalculateStoredReport($user, $report, $payload)
            : $this->generateStoredReport($user, $payload);
    }

    public function failCachedDtrProgress(
        User $user,
        string $action,
        string $message,
        array $payload = [],
    ): void {
        $realtimeContext = $this->buildDtrRealtimeContext(
            action: $action,
            filters: $payload,
            batchName: $payload['batch_name'] ?? null,
            periodLabel: $payload['period_label'] ?? 'the selected attendance period',
            reportId: isset($payload['report_id']) ? (int) $payload['report_id'] : null,
        );

        $this->updateDtrProgress(
            $user,
            $realtimeContext,
            percentage: 100,
            finished: true,
            message: $message,
            failed: true,
            status: 'failed',
        );
    }

    public function generateStoredReport(User $user, array $filters): array
    {
        $this->authorizeManagementAccess($user);

        if (! filled($filters['batch_name'] ?? null)) {
            throw ValidationException::withMessages([
                'batch_name' => ['Enter a batch name before generating the DTR.'],
            ]);
        }

        $normalizedFilters = $this->normalizeGenerationFilters($filters);
        $batchName = filled($filters['batch_name'] ?? null)
            ? trim((string) $filters['batch_name'])
            : null;
        $realtimeContext = $this->buildDtrRealtimeContext(
            action: 'generate',
            filters: $filters,
            batchName: $batchName,
            periodLabel: $this->formatRealtimePeriodSummary($normalizedFilters['periods']),
        );
        $periodCount = max(count($normalizedFilters['periods']), 1);
        $totalEmployees = max(count($normalizedFilters['employee_ids']), 1);
        $totalSteps = ($periodCount * $totalEmployees) + $periodCount + 1;
        $processedSteps = 0;

        $this->updateDtrProgress(
            $user,
            $realtimeContext,
            percentage: 0,
            finished: false,
            message: 'Calculating the selected DTR batch.',
            failed: false,
            status: 'processing',
        );

        try {
            $reports = collect();

            foreach ($normalizedFilters['periods'] as $index => $period) {
                $reportData = $this->attendanceReportService->generateWithProgress(
                    $user,
                    [
                        'start_date' => $period['start_date'],
                        'end_date' => $period['end_date'],
                        'employee_ids' => $normalizedFilters['employee_ids'],
                    ],
                    function (int $completedEmployees, int $chunkTotalEmployees) use ($user, $realtimeContext, &$processedSteps, $totalSteps, $index, $totalEmployees, $period) {
                        $completedUnits = min(
                            ($index * max($totalEmployees, 1)) + $completedEmployees,
                            max($totalEmployees, 1) * max($index + 1, 1)
                        );

                        $processedSteps = $completedUnits;

                        $this->updateDtrProgress(
                            $user,
                            $realtimeContext,
                            percentage: $this->percentageFromSteps($processedSteps, $totalSteps),
                            finished: false,
                            message: sprintf(
                                'Calculating %s (%d/%d employees).',
                                $period['label'],
                                $completedEmployees,
                                max($chunkTotalEmployees, 1),
                            ),
                            failed: false,
                            status: 'processing',
                        );
                    },
                );

                $processedSteps = min((($index + 1) * $totalEmployees), $periodCount * $totalEmployees);
                $this->updateDtrProgress(
                    $user,
                    $realtimeContext,
                    percentage: $this->percentageFromSteps($processedSteps, $totalSteps),
                    finished: false,
                    message: sprintf('Calculating %s (%d/%d employees).', $period['label'], $totalEmployees, $totalEmployees),
                    failed: false,
                    status: 'processing',
                );

                $generatedReport = DB::transaction(fn () => $this->persistGeneratedReport(
                    $user,
                    $filters,
                    $reportData,
                    $batchName,
                ));
                $reports->push($generatedReport);

                $processedSteps++;
                $this->updateDtrProgress(
                    $user,
                    $realtimeContext,
                    percentage: $this->percentageFromSteps($processedSteps, $totalSteps),
                    finished: false,
                    message: 'Saving the calculated DTR batches.',
                    failed: false,
                    status: 'processing',
                );

                unset($reportData, $generatedReport);
                gc_collect_cycles();
            }
        } catch (Throwable $exception) {
            $this->updateDtrProgress(
                $user,
                $realtimeContext,
                percentage: 100,
                finished: true,
                message: $this->resolveDtrFailureMessage($exception),
                failed: true,
                status: 'failed',
            );

            throw $exception;
        }

        $processedSteps++;
        $this->updateDtrProgress(
            $user,
            $realtimeContext,
            percentage: $this->percentageFromSteps($processedSteps, $totalSteps),
            finished: false,
            message: 'Refreshing related DTR records and notifications.',
            failed: false,
            status: 'processing',
        );
        $this->bumpManagementOptionsVersion();
        $this->bumpAttendanceLogsVersion();
        $this->bumpDtrCalculationCacheVersion();

        $recipients = $reports
            ->flatMap(fn (GeneratedDtrReport $report) => $report->recipients)
            ->pluck('user')
            ->filter()
            ->unique('id')
            ->values();

        if ($recipients->isNotEmpty()) {
            $periodLabel = $reports->count() > 1
                ? 'the latest payroll cutoff periods'
                : ($reports->first()?->report_data['period']['label'] ?? 'the selected attendance period');
            $firstReport = $reports->first();

            $this->realtimePublisher->notifyUsers(
                $recipients,
                $reports->count() > 1 ? 'New attendance DTRs available' : 'New attendance DTR available',
                $reports->count() > 1
                    ? "Your split DTRs for {$periodLabel} are ready to review."
                    : "Your DTR for {$periodLabel} is ready to review.",
                $reports->count() > 1 || ! $firstReport
                    ? '/portal/dtr'
                    : "/portal/dtr?report={$firstReport->id}",
                'attendance',
                [
                    'generated_dtr_report_id' => $firstReport?->id,
                    'generated_dtr_report_ids' => $reports->pluck('id')->all(),
                ],
            );

            $recipients->each(function (User $recipient) use ($reports) {
                if ($recipient->employee_id) {
                    $this->bumpPortalReportsVersionForEmployee($recipient->employee_id);
                }

                $this->realtimePublisher->broadcastPortalAttendanceReportsChanged(
                    $recipient,
                    $reports->first()?->id,
                );
            });
        }

        Cache::add('portal-attendance-reports:admin:version', 1, now()->addDay());
        Cache::increment('portal-attendance-reports:admin:version');

        $this->notifyTimekeeper($user, collect($reports), 'generate');
        $this->updateDtrProgress(
            $user,
            [
                ...$realtimeContext,
                'report_id' => $reports->first()?->id,
            ],
            percentage: 100,
            finished: true,
            message: $reports->count() > 1
                ? 'Calculated DTR batches are ready.'
                : 'Calculated DTR batch is ready.',
            failed: false,
            status: 'completed',
        );

        return [
            'reports' => $reports
                ->map(fn (GeneratedDtrReport $report) => $this->serializeGeneratedReport($report, includeFullData: true))
                ->values()
                ->all(),
            'generated_count' => $reports->count(),
        ];
    }

    public function recalculateStoredReport(User $user, GeneratedDtrReport $report, array $context = []): array
    {
        $this->authorizeManagementAccess($user);

        $filters = $report->filter_snapshot ?? [];

        if (! is_array($filters) || $filters === []) {
            throw ValidationException::withMessages([
                'report' => ['This calculated DTR does not have a reusable calculation snapshot.'],
            ]);
        }

        $filters['batch_name'] = $report->batch_name;
        $normalizedFilters = $this->normalizeGenerationFilters($filters);
        $realtimeContext = $this->buildDtrRealtimeContext(
            action: 'recalculate',
            filters: [...$filters, ...$context],
            batchName: $report->batch_name,
            periodLabel: $report->report_data['period']['label'] ?? $this->formatRealtimePeriodLabel(
                CarbonImmutable::parse(optional($report->start_date)->format('Y-m-d') ?: now()->format('Y-m-d')),
                CarbonImmutable::parse(optional($report->end_date)->format('Y-m-d') ?: now()->format('Y-m-d')),
            ),
            reportId: $report->id,
        );
        $targetPeriod = collect($normalizedFilters['periods'])
            ->first(function (array $period) use ($report) {
                return ($period['start_date'] ?? null) === optional($report->start_date)->format('Y-m-d')
                    && ($period['end_date'] ?? null) === optional($report->end_date)->format('Y-m-d');
            }) ?? [
                'start_date' => optional($report->start_date)->format('Y-m-d'),
                'end_date' => optional($report->end_date)->format('Y-m-d'),
                'label' => $report->report_data['period']['label'] ?? 'the selected attendance period',
            ];
        $totalEmployees = max(count($normalizedFilters['employee_ids']), 1);
        $totalSteps = $totalEmployees + 2;
        $processedSteps = 0;

        $this->updateDtrProgress(
            $user,
            $realtimeContext,
            percentage: 0,
            finished: false,
            message: 'Recalculating the selected DTR batch.',
            failed: false,
            status: 'processing',
        );

        try {
            $matchingReportData = $this->attendanceReportService->generateWithProgress(
                $user,
                [
                    'start_date' => $targetPeriod['start_date'],
                    'end_date' => $targetPeriod['end_date'],
                    'employee_ids' => $normalizedFilters['employee_ids'],
                ],
                function (int $completedEmployees, int $chunkTotalEmployees) use ($user, $realtimeContext, &$processedSteps, $totalSteps, $targetPeriod) {
                    $processedSteps = min($completedEmployees, max($chunkTotalEmployees, 1));

                    $this->updateDtrProgress(
                        $user,
                        $realtimeContext,
                        percentage: $this->percentageFromSteps($processedSteps, $totalSteps),
                        finished: false,
                        message: sprintf(
                            'Calculating %s (%d/%d employees).',
                            $targetPeriod['label'] ?? 'the selected attendance period',
                            $completedEmployees,
                            max($chunkTotalEmployees, 1),
                        ),
                        failed: false,
                        status: 'processing',
                    );
                },
            );

            $updatedReport = DB::transaction(fn () => $this->persistGeneratedReport(
                $user,
                $filters,
                $matchingReportData,
                $report->batch_name,
                $report,
            ));

            $processedSteps++;
            $this->updateDtrProgress(
                $user,
                $realtimeContext,
                percentage: $this->percentageFromSteps($processedSteps, $totalSteps),
                finished: false,
                message: 'Saving the recalculated DTR batch.',
                failed: false,
                status: 'processing',
            );

            unset($matchingReportData);
            gc_collect_cycles();
        } catch (Throwable $exception) {
            $this->updateDtrProgress(
                $user,
                $realtimeContext,
                percentage: 100,
                finished: true,
                message: $this->resolveDtrFailureMessage($exception),
                failed: true,
                status: 'failed',
            );

            throw $exception;
        }

        $processedSteps++;
        $this->updateDtrProgress(
            $user,
            $realtimeContext,
            percentage: $this->percentageFromSteps($processedSteps, $totalSteps),
            finished: false,
            message: 'Refreshing the recalculated DTR batch.',
            failed: false,
            status: 'processing',
        );
        $this->bumpManagementOptionsVersion();
        $this->bumpAttendanceLogsVersion();
        $this->bumpDtrCalculationCacheVersion();

        $recipients = $updatedReport->recipients
            ->pluck('user')
            ->filter()
            ->unique('id')
            ->values();

        $this->notifyReportRecipients(collect([$updatedReport]), $recipients);
        $this->notifyTimekeeper($user, collect([$updatedReport]), 'recalculate');
        $this->updateDtrProgress(
            $user,
            [
                ...$realtimeContext,
                'report_id' => $updatedReport->id,
            ],
            percentage: 100,
            finished: true,
            message: 'The recalculated DTR batch is ready.',
            failed: false,
            status: 'completed',
        );

        return [
            'reports' => [
                $this->serializeGeneratedReport($updatedReport, includeFullData: true),
            ],
            'generated_count' => 1,
        ];
    }

    public function updateAttendanceLog(User $user, AttendanceLog $log, array $payload): array
    {
        $this->authorizeManagementAccess($user);

        $timezone = trim((string) ($payload['timezone'] ?? $log->timezone ?: 'Asia/Manila'));
        $attendanceDate = CarbonImmutable::parse((string) $payload['attendance_date'], $timezone)->startOfDay();
        $clockInAt = $this->combineLocalAttendanceDateAndTime(
            $attendanceDate,
            $payload['clock_in_time'] ?? null,
            $timezone,
        );
        $clockOutAt = $this->combineLocalAttendanceDateAndTime(
            $attendanceDate,
            $payload['clock_out_time'] ?? null,
            $timezone,
        );

        if ($clockInAt && $clockOutAt && $clockOutAt->lessThanOrEqualTo($clockInAt)) {
            $clockOutAt = $clockOutAt->addDay();
        }

        $workedMinutes = 0;

        if ($clockInAt && $clockOutAt) {
            $workedMinutes = $clockInAt->diffInMinutes($clockOutAt);
        }

        $log->forceFill([
            'timezone' => $timezone,
            'attendance_date' => $attendanceDate->format('Y-m-d'),
            'clock_in_at' => $clockInAt?->setTimezone('UTC'),
            'clock_out_at' => $clockOutAt?->setTimezone('UTC'),
            'worked_minutes' => $workedMinutes,
        ])->save();

        $this->bumpAttendanceLogsVersion();
        $this->bumpDtrCalculationCacheVersion();
        $this->bumpPortalReportsVersionForEmployee((int) $log->employee_id);

        return $this->serializeAttendanceLog($log->fresh(['employee.user.roles', 'user:id,name']));
    }

    public function recentGeneratedReports(User $user, int $limit = 8): array
    {
        $this->authorizeManagementAccess($user);

        $version = (int) Cache::get('attendance-management:dtr-calculation:version', 1);

        return Cache::remember(
            'attendance-management:recent-reports:'.md5(json_encode([$user->id, $limit, $version])),
            now()->addMinutes(3),
            function () use ($limit) {
                $reportIds = GeneratedDtrReport::query()
                    ->latest('generated_at')
                    ->limit($limit)
                    ->pluck('id')
                    ->all();

                return $this->loadGeneratedReportsByIds($reportIds)
                    ->map(fn (GeneratedDtrReport $report) => $this->serializeGeneratedReport($report, includeFullData: false))
                    ->values()
                    ->all();
            }
        );
    }

    public function generatedReportDetail(User $user, GeneratedDtrReport $report): array
    {
        $this->authorizeManagementAccess($user);

        return $this->serializeGeneratedReport(
            $report->loadMissing(['generatedBy:id,name', 'recipients']),
            includeFullData: true,
        );
    }

    public function portalGeneratedReports(User $user, int $limit = 8): array
    {
        return $this->portalDtrRecords($user, ['limit' => $limit]);
    }

    public function portalDtrRecords(User $user, array $filters = []): array
    {
        $normalizedFilters = $this->normalizePortalDtrFilters($filters);
        $version = (int) Cache::get($this->portalReportsVersionKeyForUser($user), 1);

        return Cache::remember(
            'portal-dtr-records:'.md5(json_encode([$user->id, $normalizedFilters, $version])),
            now()->addMinutes(3),
            function () use ($normalizedFilters, $user) {
                $query = $this->portalDtrRecordsQuery($user)
                    ->when(
                        $normalizedFilters['month'] !== '',
                        function (Builder $builder) use ($normalizedFilters) {
                            $referenceMonth = CarbonImmutable::createFromFormat('Y-m', $normalizedFilters['month']);

                            $builder
                                ->whereDate('generated_dtr_reports.start_date', '>=', $referenceMonth->startOfMonth()->format('Y-m-d'))
                                ->whereDate('generated_dtr_reports.start_date', '<=', $referenceMonth->endOfMonth()->format('Y-m-d'));
                        }
                    )
                    ->when(
                        $normalizedFilters['cutoff'] === 'first_half',
                        fn (Builder $builder) => $builder->whereDay('generated_dtr_reports.start_date', 1)
                    )
                    ->when(
                        $normalizedFilters['cutoff'] === 'second_half',
                        fn (Builder $builder) => $builder->whereDay('generated_dtr_reports.start_date', 16)
                    )
                    ->orderByDesc('generated_dtr_reports.generated_at');

                if ($normalizedFilters['limit'] > 0) {
                    $query->limit($normalizedFilters['limit']);
                }

                $reportIds = $query
                    ->pluck('generated_dtr_reports.id')
                    ->map(fn ($id) => (int) $id)
                    ->all();

                return $this->loadGeneratedReportsByIds($reportIds)
                    ->map(fn (GeneratedDtrReport $report) => $this->serializeGeneratedReport(
                        $report,
                        employeeId: $user->isAdminLike() ? null : $user->employee_id,
                        includeFullData: false,
                    ))
                    ->values()
                    ->all();
            }
        );
    }

    public function portalGeneratedReportDetail(User $user, GeneratedDtrReport $report): array
    {
        if (! $user->isAdminLike()) {
            $isRecipient = GeneratedDtrReportRecipient::query()
                ->where('generated_dtr_report_id', $report->id)
                ->where('employee_id', $user->employee_id)
                ->exists();

            if (! $isRecipient) {
                throw new HttpException(403, 'You are not allowed to view this generated DTR report.');
            }
        }

        return $this->serializeGeneratedReport(
            $report->loadMissing(['generatedBy:id,name', 'recipients']),
            employeeId: $user->isAdminLike() ? null : $user->employee_id,
            includeFullData: true,
        );
    }

    public function portalDtrFilterOptions(User $user): array
    {
        $version = (int) Cache::get($this->portalReportsVersionKeyForUser($user), 1);

        return Cache::remember(
            'portal-dtr-filter-options:'.md5(json_encode([$user->id, $version])),
            now()->addMinutes(10),
            function () use ($user) {
                $records = $this->portalDtrRecordsQuery($user)
                    ->select('generated_dtr_reports.start_date')
                    ->orderByDesc('generated_dtr_reports.start_date')
                    ->get();

                return [
                    'months' => $records
                        ->map(fn ($record) => optional($record->start_date)->format('Y-m'))
                        ->filter()
                        ->unique()
                        ->values()
                        ->map(fn (string $value) => [
                            'value' => $value,
                            'label' => CarbonImmutable::createFromFormat('Y-m', $value)->format('F Y'),
                        ])
                        ->all(),
                    'cutoffs' => [
                        ['value' => 'all', 'label' => 'All cutoffs'],
                        ['value' => 'first_half', 'label' => '1-15 of the month'],
                        ['value' => 'second_half', 'label' => '16-end of the month'],
                    ],
                    'can_view_all' => $user->isAdminLike(),
                ];
            }
        );
    }

    public function bumpAttendanceLogsVersion(): void
    {
        Cache::add('attendance-management:logs:version', 1, now()->addDay());
        Cache::increment('attendance-management:logs:version');
    }

    public function bumpManagementOptionsVersion(): void
    {
        Cache::add('attendance-management:options:version', 1, now()->addDay());
        Cache::increment('attendance-management:options:version');
    }

    public function bumpDtrCalculationCacheVersion(): void
    {
        Cache::add('attendance-management:dtr-calculation:version', 1, now()->addDay());
        Cache::increment('attendance-management:dtr-calculation:version');
    }

    public function bumpPortalReportsVersionForEmployee(int $employeeId): void
    {
        Cache::add($this->portalReportsVersionKey($employeeId), 1, now()->addDay());
        Cache::increment($this->portalReportsVersionKey($employeeId));
    }

    protected function portalReportsVersionKey(int $employeeId): string
    {
        return "portal-attendance-reports:employee:{$employeeId}:version";
    }

    protected function portalReportsVersionKeyForUser(User $user): string
    {
        if ($user->isAdminLike()) {
            return 'portal-attendance-reports:admin:version';
        }

        return $this->portalReportsVersionKey((int) $user->employee_id);
    }

    protected function portalDtrRecordsQuery(User $user): Builder
    {
        $query = GeneratedDtrReport::query()
            ->select([
                'generated_dtr_reports.id',
                'generated_dtr_reports.generated_at',
            ])
            ->distinct();

        if ($user->isAdminLike()) {
            return $query;
        }

        if (! $user->employee_id) {
            return $query->whereRaw('1 = 0');
        }

        return $query
            ->join(
                'generated_dtr_report_recipients',
                'generated_dtr_reports.id',
                '=',
                'generated_dtr_report_recipients.generated_dtr_report_id'
            )
            ->where('generated_dtr_report_recipients.employee_id', $user->employee_id);
    }

    protected function normalizePortalDtrFilters(array $filters): array
    {
        $month = trim((string) ($filters['month'] ?? ''));
        $cutoff = trim((string) ($filters['cutoff'] ?? 'all'));

        if ($month !== '' && ! preg_match('/^\d{4}-\d{2}$/', $month)) {
            $month = '';
        }

        if (! in_array($cutoff, ['all', 'first_half', 'second_half'], true)) {
            $cutoff = 'all';
        }

        return [
            'month' => $month,
            'cutoff' => $cutoff,
            'limit' => max(0, (int) ($filters['limit'] ?? 0)),
        ];
    }

    protected function loadGeneratedReportsByIds(array $reportIds)
    {
        if ($reportIds === []) {
            return collect();
        }

        $orderMap = array_flip($reportIds);

        return GeneratedDtrReport::query()
            ->with(['generatedBy:id,name', 'recipients'])
            ->whereIn('id', $reportIds)
            ->get()
            ->sortBy(fn (GeneratedDtrReport $report) => $orderMap[$report->id] ?? PHP_INT_MAX)
            ->values();
    }

    protected function normalizeGenerationFilters(array $filters): array
    {
        $periods = $this->resolveGenerationPeriods($filters);
        $scope = $filters['scope'];
        $query = Employee::query();

        if ($scope === 'division') {
            $division = trim((string) ($filters['division'] ?? ''));

            if ($division === '') {
                throw ValidationException::withMessages([
                    'division' => ['Select a division before generating the DTR.'],
                ]);
            }

            $query->where('department', $division);
        }

        if ($scope === 'section') {
            $section = trim((string) ($filters['section'] ?? ''));

            if ($section === '') {
                throw ValidationException::withMessages([
                    'section' => ['Select a section before generating the DTR.'],
                ]);
            }

            $query->where('section', $section);

            if (filled($filters['division'] ?? null)) {
                $query->where('department', $filters['division']);
            }
        }

        if ($scope === 'employee') {
            $employeeId = (int) ($filters['employee_id'] ?? 0);

            if ($employeeId <= 0) {
                throw ValidationException::withMessages([
                    'employee_id' => ['Select an employee before generating the DTR.'],
                ]);
            }

            $query->whereKey($employeeId);
        }

        $employeeIds = $query
            ->orderBy('last_name')
            ->orderBy('first_name')
            ->pluck('id')
            ->values();

        if ($employeeIds->isEmpty()) {
            throw ValidationException::withMessages([
                'scope' => ['No employees matched the selected attendance filters.'],
            ]);
        }

        return [
            'employee_ids' => $employeeIds->all(),
            'periods' => $periods,
        ];
    }

    protected function resolveGenerationPeriods(array $filters): array
    {
        $cutoff = trim((string) ($filters['cutoff'] ?? ''));
        $referenceMonths = collect();

        if (filled($filters['reference_month'] ?? null)) {
            $normalizedMonth = $this->normalizeReferenceMonthValue($filters['reference_month']);

            if ($normalizedMonth) {
                $referenceMonths = collect([$normalizedMonth]);
            }
        }

        if ($referenceMonths->isEmpty() && filled($filters['reference_month'] ?? null)) {
            $normalizedMonth = $this->normalizeReferenceMonthValue($filters['reference_month']);

            if ($normalizedMonth) {
                $referenceMonths = collect([$normalizedMonth]);
            }
        }

        if ($referenceMonths->isNotEmpty()) {
            if (! in_array($cutoff, ['first_half', 'second_half'], true)) {
                throw ValidationException::withMessages([
                    'cutoff' => ['Select a cutoff period before generating the DTR.'],
                ]);
            }

            return $referenceMonths
                ->map(function (string $value) use ($cutoff) {
                    $referenceDate = CarbonImmutable::createFromFormat('Y-m', $value)->startOfMonth();
                    [$startDate, $endDate] = match ($cutoff) {
                        'first_half' => [$referenceDate, $referenceDate->addDays(14)],
                        'second_half' => [$referenceDate->addDays(15), $referenceDate->endOfMonth()],
                    };

                    return [
                        'reference_month' => $value,
                        'cutoff' => $cutoff,
                        'start_date' => $startDate->format('Y-m-d'),
                        'end_date' => $endDate->format('Y-m-d'),
                        'label' => sprintf(
                            '%s (%s)',
                            $referenceDate->format('F Y'),
                            $cutoff === 'first_half' ? '1-15' : '16-end'
                        ),
                    ];
                })
                ->values()
                ->all();
        }

        $startDate = CarbonImmutable::parse((string) ($filters['start_date'] ?? ''))->startOfDay();
        $endDate = CarbonImmutable::parse((string) ($filters['end_date'] ?? ''))->startOfDay();

        return [[
            'start_date' => $startDate->format('Y-m-d'),
            'end_date' => $endDate->format('Y-m-d'),
            'label' => $this->formatRealtimePeriodLabel($startDate, $endDate),
        ]];
    }

    protected function serializeAttendanceLog(AttendanceLog $log): array
    {
        return [
            'id' => $log->id,
            'attendance_date' => optional($log->attendance_date)->format('Y-m-d'),
            'timezone' => $log->timezone,
            'clock_in_at' => optional($log->clock_in_local)->toIso8601String(),
            'clock_out_at' => optional($log->clock_out_local)->toIso8601String(),
            'clock_in_time' => optional($log->clock_in_local)->format('H:i'),
            'clock_out_time' => optional($log->clock_out_local)->format('H:i'),
            'worked_minutes' => $log->worked_minutes,
            'status' => $log->clock_out_at ? 'completed' : 'active',
            'employee' => $log->employee ? $this->serializeEmployeeOption($log->employee) : null,
            'recorded_by' => $log->user?->name,
        ];
    }

    protected function serializeEmployeeOption(Employee $employee): array
    {
        return [
            'id' => $employee->id,
            'employee_code' => $employee->employee_code,
            'full_name' => $employee->full_name,
            'division' => $employee->department,
            'department' => $employee->department,
            'section' => $employee->section,
            'position' => $employee->position,
            'role' => $employee->user?->roles->first()?->name,
        ];
    }

    protected function serializeGeneratedReport(
        GeneratedDtrReport $report,
        ?int $employeeId = null,
        bool $includeFullData = false,
    ): array {
        $data = $employeeId
            ? $this->filterReportDataForEmployee($report->report_data, $employeeId)
            : $report->report_data;

        return [
            'id' => $report->id,
            'scope_type' => $report->scope_type,
            'scope_label' => $this->scopeLabel($report),
            'batch_name' => $report->batch_name,
            'division' => $report->division,
            'section' => $report->section,
            'start_date' => optional($report->start_date)->format('Y-m-d'),
            'end_date' => optional($report->end_date)->format('Y-m-d'),
            'generated_at' => optional($report->generated_at)->toIso8601String(),
            'generated_by' => $report->generatedBy?->name,
            'employee_count' => $employeeId ? count($data['employees'] ?? []) : $report->employee_count,
            'period_label' => $data['period']['label'] ?? sprintf(
                '%s to %s',
                optional($report->start_date)->format('M d, Y'),
                optional($report->end_date)->format('M d, Y'),
            ),
            'report' => $includeFullData ? $data : null,
        ];
    }

    protected function filterReportDataForEmployee(array $reportData, int $employeeId): array
    {
        $employees = collect($reportData['employees'] ?? [])
            ->filter(fn (array $entry) => (int) ($entry['employee']['id'] ?? 0) === $employeeId)
            ->values()
            ->all();

        return [
            ...$reportData,
            'employees' => $employees,
        ];
    }

    protected function scopeLabel(GeneratedDtrReport $report): string
    {
        return match ($report->scope_type) {
            'division' => $report->division ? "Division: {$report->division}" : 'Division',
            'section' => $report->section ? "Section: {$report->section}" : 'Section',
            'employee' => $report->employee_count === 1 ? 'Specific employee' : 'Employee selection',
            default => 'All employees',
        };
    }

    protected function combineLocalAttendanceDateAndTime(
        CarbonInterface $attendanceDate,
        ?string $time,
        string $timezone,
    ): ?CarbonImmutable {
        if (! filled($time)) {
            return null;
        }

        return CarbonImmutable::parse(
            sprintf('%s %s', $attendanceDate->format('Y-m-d'), $time),
            $timezone,
        );
    }

    protected function persistGeneratedReport(
        User $user,
        array $filters,
        array $reportData,
        ?string $batchName = null,
        ?GeneratedDtrReport $existingReport = null,
    ): GeneratedDtrReport {
        $employees = collect($reportData['employees'] ?? []);
        $generatedReport = $existingReport ?? new GeneratedDtrReport();

        $generatedReport->fill([
            'generated_by_user_id' => $user->id,
            'scope_type' => $filters['scope'],
            'batch_name' => $batchName,
            'division' => $filters['division'] ?? null,
            'section' => $filters['section'] ?? null,
            'start_date' => $reportData['period']['start_date'],
            'end_date' => $reportData['period']['end_date'],
            'employee_count' => $employees->count(),
            'filter_snapshot' => $filters,
            'report_data' => $reportData,
            'generated_at' => now(),
        ]);
        $generatedReport->save();

        GeneratedDtrReportRecipient::query()
            ->where('generated_dtr_report_id', $generatedReport->id)
            ->delete();

        $recipientEmployeeIds = $employees
            ->map(fn (array $entry) => (int) ($entry['employee']['id'] ?? 0))
            ->filter(fn (int $employeeId) => $employeeId > 0)
            ->unique()
            ->values();
        $recipientUsersByEmployeeId = Employee::query()
            ->with('user:id,employee_id')
            ->whereIn('id', $recipientEmployeeIds->all())
            ->get()
            ->keyBy('id');

        $recipientRows = $employees
            ->map(function (array $entry) use ($generatedReport, $recipientUsersByEmployeeId) {
                $employeeId = (int) ($entry['employee']['id'] ?? 0);

                if ($employeeId <= 0) {
                    return null;
                }

                $employee = $recipientUsersByEmployeeId->get($employeeId);

                if (! $employee) {
                    return null;
                }

                return [
                    'generated_dtr_report_id' => $generatedReport->id,
                    'employee_id' => $employee->id,
                    'user_id' => $employee->user?->id,
                    'created_at' => now(),
                    'updated_at' => now(),
                ];
            })
            ->filter()
            ->values()
            ->all();

        if ($recipientRows !== []) {
            GeneratedDtrReportRecipient::query()->insert($recipientRows);
        }

        return $generatedReport->fresh(['generatedBy:id,name', 'recipients.employee.user']);
    }

    protected function notifyReportRecipients($reports, $recipients): void
    {
        if ($recipients->isEmpty()) {
            return;
        }

        $firstReport = $reports->first();
        $periodLabel = $reports->count() > 1
            ? 'the latest payroll cutoff periods'
            : ($firstReport?->report_data['period']['label'] ?? 'the selected attendance period');

        $this->realtimePublisher->notifyUsers(
            $recipients,
            $reports->count() > 1 ? 'New attendance DTRs available' : 'New attendance DTR available',
            $reports->count() > 1
                ? "Your split DTRs for {$periodLabel} are ready to review."
                : "Your DTR for {$periodLabel} is ready to review.",
            $reports->count() > 1 || ! $firstReport
                ? '/portal/dtr'
                : "/portal/dtr?report={$firstReport->id}",
            'attendance',
            [
                'generated_dtr_report_id' => $firstReport?->id,
                'generated_dtr_report_ids' => $reports->pluck('id')->all(),
            ],
        );

        $recipients->each(function (User $recipient) use ($reports) {
            if ($recipient->employee_id) {
                $this->bumpPortalReportsVersionForEmployee($recipient->employee_id);
            }

            $this->realtimePublisher->broadcastPortalAttendanceReportsChanged(
                $recipient,
                $reports->first()?->id,
            );
        });

        Cache::add('portal-attendance-reports:admin:version', 1, now()->addDay());
        Cache::increment('portal-attendance-reports:admin:version');
    }

    protected function notifyTimekeeper(User $user, $reports, string $action): void
    {
        $firstReport = $reports->first();
        $periodLabel = $reports->count() > 1
            ? 'the selected reference months'
            : ($firstReport?->report_data['period']['label'] ?? 'the selected attendance period');

        $this->realtimePublisher->notifyUsers(
            [$user],
            $action === 'recalculate' ? 'DTR recalculation completed' : 'DTR calculation completed',
            $action === 'recalculate'
                ? "The DTR recalculation for {$periodLabel} finished successfully."
                : "The DTR calculation for {$periodLabel} finished successfully.",
            '/attendance-management',
            'attendance',
            [
                'generated_dtr_report_id' => $firstReport?->id,
                'generated_dtr_report_ids' => $reports->pluck('id')->all(),
                'action' => $action,
            ],
        );
    }

    protected function buildDtrRealtimeContext(
        string $action,
        array $filters,
        ?string $batchName,
        string $periodLabel,
        ?int $reportId = null,
    ): array {
        return [
            'event_id' => (string) Str::uuid(),
            'action' => $action,
            'scope' => $filters['scope'] ?? null,
            'batch_name' => $batchName,
            'period_label' => $periodLabel,
            'request_token' => filled($filters['request_token'] ?? null)
                ? (string) $filters['request_token']
                : (string) Str::uuid(),
            'report_id' => $reportId,
        ];
    }

    protected function buildQueuedRealtimeContext(string $action, array $payload, ?GeneratedDtrReport $report = null): array
    {
        $filters = $action === 'recalculate' && $report
            ? array_merge((array) ($report->filter_snapshot ?? []), $payload, ['batch_name' => $report->batch_name])
            : $payload;
        $normalizedFilters = $this->normalizeGenerationFilters($filters);

        return $this->buildDtrRealtimeContext(
            action: $action,
            filters: $filters,
            batchName: $filters['batch_name'] ?? $report?->batch_name,
            periodLabel: $report?->report_data['period']['label'] ?? $this->formatRealtimePeriodSummary($normalizedFilters['periods']),
            reportId: $report?->id,
        );
    }

    protected function resolveDtrFailureMessage(Throwable $exception): string
    {
        if ($exception instanceof ValidationException) {
            return collect($exception->errors())
                ->flatten()
                ->filter()
                ->join(' ') ?: 'The DTR request needs review before it can continue.';
        }

        return 'The DTR request could not be completed.';
    }

    protected function formatRealtimePeriodLabel(CarbonImmutable $startDate, CarbonImmutable $endDate): string
    {
        return sprintf('%s to %s', $startDate->format('M d, Y'), $endDate->format('M d, Y'));
    }

    protected function formatRealtimePeriodSummary(array $periods): string
    {
        $labels = collect($periods)
            ->pluck('label')
            ->filter()
            ->values();

        if ($labels->isEmpty()) {
            return 'the selected attendance period';
        }

        if ($labels->count() === 1) {
            return (string) $labels->first();
        }

        return sprintf('%d selected reference months', $labels->count());
    }

    protected function normalizeReferenceMonthValue(mixed $value): ?string
    {
        if (! is_string($value) || trim($value) === '') {
            return null;
        }

        $value = trim($value);

        if (preg_match('/^\d{4}-\d{2}$/', $value) === 1) {
            return $value;
        }

        return CarbonImmutable::parse($value)->startOfMonth()->format('Y-m');
    }

    protected function assertNoActiveDtrProcess(User $user): void
    {
        $state = $this->dtrProgress($user);

        if (! $this->isActiveDtrState($state)) {
            return;
        }

        throw ValidationException::withMessages([
            'dtr_process' => [
                'A DTR calculation is already running. Wait for the current process to finish before starting another one.',
            ],
        ]);
    }

    protected function isActiveDtrState(?array $state): bool
    {
        if (! is_array($state)) {
            return false;
        }

        return ! ($state['finished'] ?? false)
            && in_array((string) ($state['status'] ?? ''), self::ACTIVE_DTR_STATUSES, true);
    }

    protected function isStaleDtrState(?array $state): bool
    {
        if (! $this->isActiveDtrState($state)) {
            return false;
        }

        $updatedAt = $state['updated_at'] ?? null;

        if (! is_string($updatedAt) || trim($updatedAt) === '') {
            return false;
        }

        try {
            return CarbonImmutable::parse($updatedAt)->lt(
                CarbonImmutable::now()->subMinutes(self::STALE_DTR_PROGRESS_MINUTES),
            );
        } catch (Throwable) {
            return false;
        }
    }

    protected function resolveCachedReportDataSets(
        User $user,
        array $normalizedFilters,
        array $realtimeContext,
        callable $progressCallback,
    ): array
    {
        $cacheKey = $this->dtrCalculationCacheKey($normalizedFilters);
        $cachedData = Cache::get($cacheKey);
        $periods = collect($normalizedFilters['periods'])->values();
        $totalPeriods = max($periods->count(), 1);
        $employeesPerPeriod = max(count($normalizedFilters['employee_ids'] ?? []), 1);
        $totalUnits = max($totalPeriods * $employeesPerPeriod, 1);

        if (is_array($cachedData) && $cachedData !== []) {
            $progressCallback(
                $totalUnits,
                $totalUnits,
                'Loaded cached DTR calculation data.'
            );

            return $cachedData;
        }

        $reportDataSets = $periods
            ->map(function (array $period, int $index) use ($user, $normalizedFilters, $progressCallback, $employeesPerPeriod, $totalUnits) {
                $reportData = $this->attendanceReportService->generateWithProgress(
                    $user,
                    [
                        'start_date' => $period['start_date'],
                        'end_date' => $period['end_date'],
                        'employee_ids' => $normalizedFilters['employee_ids'],
                    ],
                    function (int $completedEmployees, int $totalEmployees) use ($progressCallback, $index, $employeesPerPeriod, $totalUnits, $period) {
                        $completedUnits = min(
                            ($index * $employeesPerPeriod) + $completedEmployees,
                            $totalUnits,
                        );

                        $progressCallback(
                            $completedUnits,
                            $totalUnits,
                            sprintf(
                                'Calculating %s (%d/%d employees).',
                                $period['label'],
                                $completedEmployees,
                                max($totalEmployees, 1),
                            ),
                        );
                    },
                );

                return $reportData;
            })
            ->all();

        Cache::put($cacheKey, $reportDataSets, now()->addMinutes(10));

        return $reportDataSets;
    }

    protected function dtrCalculationCacheKey(array $normalizedFilters): string
    {
        $version = (int) Cache::get('attendance-management:dtr-calculation:version', 1);

        return 'attendance-management:dtr-calculation:'.md5(json_encode([
            'version' => $version,
            'employee_ids' => $normalizedFilters['employee_ids'] ?? [],
            'periods' => $normalizedFilters['periods'] ?? [],
        ]));
    }

    protected function percentageFromSteps(int $processedSteps, int $totalSteps): int
    {
        if ($totalSteps <= 0) {
            return 100;
        }

        return max(0, min(100, (int) floor(($processedSteps / $totalSteps) * 100)));
    }

    protected function updateDtrProgress(
        User $user,
        array $realtimeContext,
        int $percentage,
        bool $finished,
        ?string $message = null,
        bool $failed = false,
        string $status = 'progress',
    ): void {
        $payload = $this->dtrProgressTracker->update(
            $user->id,
            (string) $realtimeContext['request_token'],
            [
            'percentage' => max(0, min(100, $percentage)),
            'finished' => $finished,
            'action' => $realtimeContext['action'] ?? null,
            'report_id' => $realtimeContext['report_id'] ?? null,
            'batch_name' => $realtimeContext['batch_name'] ?? null,
            'period_label' => $realtimeContext['period_label'] ?? null,
            'message' => $message,
            'failed' => $failed,
            'status' => $status,
        ]);

        try {
            if ($finished) {
                broadcast(new DtrCompleted(
                    userId: $user->id,
                    requestToken: (string) ($payload['request_token'] ?? Str::uuid()),
                    action: $payload['action'],
                    reportId: $payload['report_id'],
                    message: $payload['message'],
                    failed: $payload['failed'],
                ));
            } else {
                broadcast(new DtrProgressUpdated(
                    userId: $user->id,
                    requestToken: (string) ($payload['request_token'] ?? Str::uuid()),
                    percentage: $payload['percentage'],
                    action: $payload['action'],
                    reportId: $payload['report_id'],
                    message: $payload['message'],
                    status: $payload['status'],
                ));
            }
        } catch (Throwable $exception) {
            Log::warning('DTR progress broadcast skipped because the broadcast server is unavailable.', [
                'user_id' => $user->id,
                'message' => $exception->getMessage(),
            ]);
        }

        if ($finished) {
            $this->dtrProgressTracker->clearCurrentForUser(
                $user->id,
                isset($payload['request_token']) ? (string) $payload['request_token'] : null,
            );
        }
    }
}
