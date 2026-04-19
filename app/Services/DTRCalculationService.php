<?php

namespace App\Services;

use App\Models\AttendanceLog;
use App\Models\Employee;
use App\Models\LeaveRequest;
use App\Models\OvertimeRequest;
use App\Models\ScheduleAssignment;
use Carbon\CarbonImmutable;
use Carbon\CarbonPeriod;
use Illuminate\Support\Collection;

class DTRCalculationService
{
    public function __construct(
        protected ScheduleAssignmentService $scheduleAssignmentService,
        protected HolidayPayService $holidayPayService,
    ) {}

    public function calculateEmployeeRange(
        Employee $employee,
        CarbonImmutable $startDate,
        CarbonImmutable $endDate,
        Collection $logsByDate,
        Collection $overtimeRequestsByDate,
        Collection $leaveRequests,
        Collection $assignments,
        Collection $calendarDaysByDate,
    ): array {
        $periodDays = collect(iterator_to_array(CarbonPeriod::create($startDate, $endDate)))
            ->map(fn ($date) => CarbonImmutable::parse($date))
            ->values();

        $validationIssues = [];

        $rows = $periodDays->map(function (CarbonImmutable $date) use (
            $employee,
            $logsByDate,
            $overtimeRequestsByDate,
            $leaveRequests,
            $assignments,
            $calendarDaysByDate,
            &$validationIssues,
        ) {
            $dateKey = $date->format('Y-m-d');

            $dailyResult = $this->calculateDay(
                employee: $employee,
                date: $date,
                logs: collect($logsByDate->get($dateKey, []))->values(),
                overtimeRequests: collect($overtimeRequestsByDate->get($dateKey, []))->values(),
                leaveRequests: $leaveRequests,
                assignments: $assignments,
                calendarDay: $calendarDaysByDate->get($dateKey),
            );

            $validationIssues = [...$validationIssues, ...$dailyResult['validation_issues']];

            return $dailyResult['row'];
        })->values();

        return [
            'rows' => $rows->all(),
            'summary' => $this->buildSummary($rows),
            'validation_issues' => array_values(array_unique($validationIssues)),
        ];
    }

    public function calculateDay(
        Employee $employee,
        CarbonImmutable $date,
        Collection $logs,
        Collection $overtimeRequests,
        Collection $leaveRequests,
        Collection $assignments,
        ?array $calendarDay = null,
    ): array {
        $schedule = $this->resolveSchedule($employee, $date, $assignments);
        $dayType = $this->resolveDayType($date, $schedule, $calendarDay);
        $leave = $this->resolveLeave($date, $leaveRequests);
        $logResult = $this->resolveLogs($logs, $schedule, $date);
        $approvedOvertime = $this->resolveApprovedOvertime($date, $overtimeRequests, $schedule);

        $actualWorkedMinutes = $this->calculateActualWorkedMinutes($logResult, $schedule);
        $regularWorkedMinutes = $this->calculateRegularWorkedMinutes($logResult, $schedule);
        $lateMinutes = $this->calculateLateMinutes($logResult, $schedule, $leave);
        $undertimeMinutes = $this->calculateUndertimeMinutes($logResult, $schedule, $leave);
        $overtimeMinutes = $this->calculateOvertimeMinutes($logResult, $schedule, $approvedOvertime);
        $breakMinutes = $this->calculateBreakDeductionMinutes($logResult, $schedule);
        $requiredMinutes = $this->expectedMinutesForDay($schedule, $leave, $dayType);
        $hasAttendance = $logResult['actual_clock_in'] !== null || $logResult['actual_clock_out'] !== null;

        $absent = $this->isAbsent(
            $schedule,
            $leave,
            $dayType,
            $requiredMinutes,
            $actualWorkedMinutes,
            $hasAttendance,
        );
        $holidayPay = $this->holidayPayService->calculate(
            employee: $employee,
            dayType: $dayType,
            schedule: $schedule,
            leave: $leave,
            workedMinutes: $actualWorkedMinutes,
            regularMinutes: $regularWorkedMinutes,
            overtimeMinutes: $overtimeMinutes,
            hasAttendance: $hasAttendance,
        );

        $annotations = $this->buildAnnotations(
            dayType: $dayType,
            schedule: $schedule,
            leave: $leave,
            logResult: $logResult,
            lateMinutes: $lateMinutes,
            undertimeMinutes: $undertimeMinutes,
            overtimeMinutes: $overtimeMinutes,
            absent: $absent,
            approvedOvertime: $approvedOvertime,
            holidayPay: $holidayPay,
        );
        $notes = $this->buildNotes(
            schedule: $schedule,
            dayType: $dayType,
            leave: $leave,
            logResult: $logResult,
            lateMinutes: $lateMinutes,
            undertimeMinutes: $undertimeMinutes,
            overtimeMinutes: $overtimeMinutes,
            absent: $absent,
            holidayPay: $holidayPay,
        );
        $tone = $this->resolveTone($annotations, $absent, $logResult);
        $validationWarnings = $this->buildValidationWarnings($logResult, $schedule, $hasAttendance);
        $validationIssues = $this->buildValidationIssues(
            employee: $employee,
            date: $date,
            logResult: $logResult,
            schedule: $schedule,
            hasAttendance: $hasAttendance,
        );

        return [
            'row' => [
                'date' => $date->format('Y-m-d'),
                'day_name' => $date->format('D'),
                'day_type' => $dayType['code'],
                'day_type_label' => $dayType['label'],
                'schedule' => $schedule ? [
                    'name' => $schedule['name'],
                    'time_in' => $schedule['time_in'],
                    'time_out' => $schedule['time_out'],
                ] : null,
                'schedule_start' => ($schedule['start_at'] ?? null)?->toIso8601String(),
                'schedule_end' => ($schedule['end_at'] ?? null)?->toIso8601String(),
                'actual_clock_in' => $logResult['actual_clock_in']?->toIso8601String(),
                'actual_clock_out' => $logResult['actual_clock_out']?->toIso8601String(),
                'clock_in_at' => $logResult['actual_clock_in']?->toIso8601String(),
                'clock_out_at' => $logResult['actual_clock_out']?->toIso8601String(),
                'total_worked_minutes' => $actualWorkedMinutes,
                'worked_minutes' => $actualWorkedMinutes,
                'regular_minutes' => $regularWorkedMinutes,
                'regular_hours' => $this->minutesToDecimalHours($regularWorkedMinutes),
                'late_minutes' => $lateMinutes,
                'undertime_minutes' => $undertimeMinutes,
                'overtime_minutes' => $overtimeMinutes,
                'overtime_hours' => $this->minutesToDecimalHours($overtimeMinutes),
                'break_minutes' => $breakMinutes,
                'break_deducted_minutes' => $breakMinutes,
                'absent' => $absent,
                'absent_flag' => $absent,
                'leave' => $leave ? [
                    'code' => $leave['code'],
                    'label' => $leave['label'],
                    'status' => 'Approved',
                    'minutes' => $leave['minutes'],
                    'is_partial' => $leave['is_partial'],
                ] : null,
                'leave_flag' => $leave !== null,
                'leave_type' => $leave['label'] ?? null,
                'holiday_flag' => $dayType['is_holiday'],
                'holiday_type' => $dayType['holiday_type'],
                'holiday_code' => $holidayPay['holiday_code'] ?? null,
                'day_classification' => $dayType['rule_key'],
                'rest_day_flag' => $dayType['is_rest_day'],
                'payable_minutes' => max(($regularWorkedMinutes ?? 0) + $overtimeMinutes, 0),
                'payable_hours' => $this->minutesToDecimalHours(max(($regularWorkedMinutes ?? 0) + $overtimeMinutes, 0)),
                'daily_rate' => $holidayPay['daily_rate'],
                'hourly_rate' => $holidayPay['hourly_rate'],
                'holiday_payable_minutes' => $holidayPay['holiday_payable_minutes'],
                'holiday_payable_hours' => $holidayPay['holiday_payable_hours'],
                'holiday_actual_worked_minutes' => in_array($dayType['rule_key'], ['regular_holiday', 'special_non_working_holiday', 'company_holiday'], true) && $actualWorkedMinutes > 0
                    ? $actualWorkedMinutes
                    : null,
                'holiday_actual_worked_hours' => in_array($dayType['rule_key'], ['regular_holiday', 'special_non_working_holiday', 'company_holiday'], true) && $actualWorkedMinutes > 0
                    ? $this->minutesToDecimalHours($actualWorkedMinutes)
                    : null,
                'holiday_pay_multiplier' => $holidayPay['holiday_pay_multiplier'],
                'holiday_unworked_multiplier' => $holidayPay['holiday_unworked_multiplier'],
                'holiday_pay_amount' => $holidayPay['holiday_pay_amount'],
                'holiday_overtime_multiplier' => $holidayPay['holiday_overtime_multiplier'],
                'holiday_overtime_amount' => $holidayPay['holiday_overtime_amount'],
                'rest_day_premium_multiplier' => $holidayPay['rest_day_premium_multiplier'],
                'holiday_rule_key' => $holidayPay['rule_key'],
                'remarks' => implode(' ', $notes),
                'status' => $this->buildStatus($absent, $leave, $logResult, $schedule, $hasAttendance),
                'validation_issues' => $logResult['issues'],
                'validation_warnings' => $validationWarnings,
                'notes' => $notes,
                'tone' => $tone,
                'annotations' => $annotations,
                'display' => [
                    'schedule' => $schedule ? trim(sprintf('%s - %s', $schedule['time_in'], $schedule['time_out'])) : '-',
                    'clock_in' => $logResult['actual_clock_in']?->format('H:i'),
                    'clock_out' => $logResult['actual_clock_out']?->format('H:i'),
                    'worked_hours' => $this->formatHours(
                        in_array($dayType['rule_key'], ['regular_holiday', 'special_non_working_holiday', 'company_holiday'], true)
                            ? 480
                            : $actualWorkedMinutes
                    ),
                    'holiday_actual_worked_hours' => in_array($dayType['rule_key'], ['regular_holiday', 'special_non_working_holiday', 'company_holiday'], true) && $actualWorkedMinutes > 0
                        ? $this->formatHours($actualWorkedMinutes)
                        : null,
                    'regular_hours' => $this->formatHours($regularWorkedMinutes),
                    'late_hours' => $this->formatHours($lateMinutes),
                    'undertime_hours' => $this->formatHours($undertimeMinutes),
                    'overtime_hours' => $this->formatHours($overtimeMinutes),
                    'break_hours' => $this->formatHours($breakMinutes),
                    'holiday_pay_amount' => $this->formatCurrency($holidayPay['holiday_pay_amount']),
                    'holiday_overtime_amount' => $this->formatCurrency($holidayPay['holiday_overtime_amount']),
                ],
            ],
            'validation_issues' => $validationIssues,
        ];
    }

    protected function resolveSchedule(Employee $employee, CarbonImmutable $date, Collection $assignments): ?array
    {
        $matchingAssignments = $assignments
            ->filter(function (ScheduleAssignment $assignment) use ($date) {
                $days = collect($assignment->working_days)->map(fn ($value) => (int) $value)->all();

                return $assignment->start_date->format('Y-m-d') <= $date->format('Y-m-d')
                    && $assignment->end_date->format('Y-m-d') >= $date->format('Y-m-d')
                    && in_array((int) $date->dayOfWeekIso, $days, true);
            })
            ->sortByDesc(fn (ScheduleAssignment $assignment) => sprintf(
                '%s-%010d',
                $assignment->start_date?->format('Ymd') ?? '00000000',
                $assignment->id
            ))
            ->values();

        /** @var ScheduleAssignment|null $assignment */
        $assignment = $matchingAssignments->first();

        if (! $assignment) {
            return null;
        }

        if (! $assignment->schedule) {
            return null;
        }

        $metadata = $this->extractScheduleConfiguration($assignment);
        $timeIn = substr((string) $assignment->schedule->time_in, 0, 5);
        $timeOut = substr((string) $assignment->schedule->time_out, 0, 5);
        $startAt = CarbonImmutable::parse(sprintf('%s %s', $date->format('Y-m-d'), $timeIn));
        $endAt = CarbonImmutable::parse(sprintf('%s %s', $date->format('Y-m-d'), $timeOut));

        if ($endAt->lessThanOrEqualTo($startAt)) {
            $endAt = $endAt->addDay();
        }

        $scheduledMinutes = max(0, $startAt->diffInMinutes($endAt));
        $unpaidBreakMinutes = min($metadata['unpaid_break_minutes'], $scheduledMinutes);

        return [
            'assignment_id' => $assignment->id,
            'schedule_id' => $assignment->schedule->id,
            'name' => $assignment->schedule->name,
            'time_in' => $timeIn,
            'time_out' => $timeOut,
            'notes' => $assignment->notes,
            'start_at' => $startAt,
            'end_at' => $endAt,
            'scheduled_minutes' => max($scheduledMinutes - $unpaidBreakMinutes, 0),
            'gross_scheduled_minutes' => $scheduledMinutes,
            'grace_period_minutes' => $metadata['grace_period_minutes'],
            'break_minutes' => $metadata['break_minutes'],
            'paid_break_minutes' => $metadata['paid_break_minutes'],
            'unpaid_break_minutes' => $unpaidBreakMinutes,
            'matching_assignment_count' => $matchingAssignments->count(),
        ];
    }

    protected function extractScheduleConfiguration(ScheduleAssignment $assignment): array
    {
        $assignmentNotes = $this->decodeScheduleNotes($assignment->notes);
        $scheduleNotes = $this->decodeScheduleNotes($assignment->schedule?->notes);

        $graceMinutes = $this->readPositiveInt($assignmentNotes, 'grace_period_minutes')
            ?? $this->readPositiveInt($assignmentNotes, 'grace_minutes')
            ?? $this->readPositiveInt($scheduleNotes, 'grace_period_minutes')
            ?? $this->readPositiveInt($scheduleNotes, 'grace_minutes')
            ?? 0;

        $unpaidBreakMinutes = $this->readPositiveInt($assignmentNotes, 'unpaid_break_minutes')
            ?? $this->readPositiveInt($assignmentNotes, 'break_minutes')
            ?? $this->readPositiveInt($scheduleNotes, 'unpaid_break_minutes')
            ?? $this->readPositiveInt($scheduleNotes, 'break_minutes')
            ?? 0;

        $paidBreakMinutes = $this->readPositiveInt($assignmentNotes, 'paid_break_minutes')
            ?? $this->readPositiveInt($scheduleNotes, 'paid_break_minutes')
            ?? 0;

        return [
            'grace_period_minutes' => max($graceMinutes, 0),
            'break_minutes' => max($paidBreakMinutes + $unpaidBreakMinutes, 0),
            'paid_break_minutes' => max($paidBreakMinutes, 0),
            'unpaid_break_minutes' => max($unpaidBreakMinutes, 0),
        ];
    }

    protected function decodeScheduleNotes(?string $notes): array
    {
        $decoded = json_decode((string) $notes, true);

        return is_array($decoded) ? $decoded : [];
    }

    protected function readPositiveInt(array $payload, string $key): ?int
    {
        if (! array_key_exists($key, $payload) || ! is_numeric($payload[$key])) {
            return null;
        }

        return max((int) $payload[$key], 0);
    }

    protected function resolveDayType(CarbonImmutable $date, ?array $schedule, ?array $calendarDay): array
    {
        $holidayType = $calendarDay['holiday']['holiday_type'] ?? null;
        $isWeekend = $date->isWeekend();
        $isWorkingDay = (bool) ($calendarDay['is_working_day'] ?? ! $isWeekend);
        $isRestDay = ! $schedule && $isWeekend;
        $holidayRestDay = $isWeekend && ! $schedule;

        if ($holidayType === 'regular_holiday') {
            return [
                'code' => 'RH',
                'label' => 'Regular Holiday',
                'tone' => 'holiday-regular',
                'is_holiday' => true,
                'holiday_type' => $holidayType,
                'is_rest_day' => $holidayRestDay,
                'rule_key' => 'regular_holiday',
            ];
        }

        if ($holidayType === 'special_non_working_holiday') {
            return [
                'code' => 'SNWH',
                'label' => 'Special Non-Working Holiday',
                'tone' => 'holiday-special',
                'is_holiday' => true,
                'holiday_type' => $holidayType,
                'is_rest_day' => $holidayRestDay,
                'rule_key' => 'special_non_working_holiday',
            ];
        }

        if ($holidayType === 'special_working_holiday') {
            return [
                'code' => 'SWH',
                'label' => 'Special Working Holiday',
                'tone' => 'holiday-working',
                'is_holiday' => true,
                'holiday_type' => $holidayType,
                'is_rest_day' => $holidayRestDay,
                'rule_key' => 'special_working_holiday',
            ];
        }

        if ($isWeekend && $isWorkingDay) {
            return [
                'code' => 'CE',
                'label' => 'Company Event',
                'tone' => 'company-event',
                'is_holiday' => false,
                'holiday_type' => null,
                'is_rest_day' => false,
                'rule_key' => 'company_event',
            ];
        }

        if ($isRestDay || $date->isWeekend()) {
            return [
                'code' => 'RD',
                'label' => 'Rest Day',
                'tone' => 'weekend',
                'is_holiday' => false,
                'holiday_type' => null,
                'is_rest_day' => true,
                'rule_key' => 'rest_day',
            ];
        }

        if (! $isWorkingDay) {
            return [
                'code' => 'CH',
                'label' => 'Company Holiday',
                'tone' => 'company-holiday',
                'is_holiday' => true,
                'holiday_type' => null,
                'is_rest_day' => $isRestDay,
                'rule_key' => 'company_holiday',
            ];
        }

        if ($schedule) {
            return [
                'code' => 'RWD',
                'label' => 'Regular Working Day',
                'tone' => 'working-day',
                'is_holiday' => false,
                'holiday_type' => null,
                'is_rest_day' => false,
                'rule_key' => 'ordinary_workday',
            ];
        }

        return [
            'code' => 'NS',
            'label' => 'No Schedule',
            'tone' => 'secondary',
            'is_holiday' => false,
            'holiday_type' => null,
            'is_rest_day' => false,
            'rule_key' => 'no_schedule',
        ];
    }

    protected function resolveLeave(CarbonImmutable $date, Collection $leaveRequests): ?array
    {
        /** @var LeaveRequest|null $leaveRequest */
        $leaveRequest = $leaveRequests->first(function (LeaveRequest $leaveRequest) use ($date) {
            return $leaveRequest->start_date?->format('Y-m-d') <= $date->format('Y-m-d')
                && $leaveRequest->end_date?->format('Y-m-d') >= $date->format('Y-m-d');
        });

        if (! $leaveRequest) {
            return null;
        }

        $rangeDays = max(
            1,
            CarbonImmutable::parse($leaveRequest->start_date)->diffInDays(CarbonImmutable::parse($leaveRequest->end_date)) + 1,
        );
        $minutes = (int) round((((float) $leaveRequest->number_of_days) / $rangeDays) * 8 * 60);

        return [
            'id' => $leaveRequest->id,
            'code' => $leaveRequest->leaveType?->leave_type_code ?: strtoupper(substr((string) $leaveRequest->leave_type, 0, 3)),
            'label' => $leaveRequest->leaveType?->leave_type_name ?: $leaveRequest->leave_type,
            'minutes' => max($minutes, 0),
            'is_partial' => $minutes > 0 && $minutes < 8 * 60,
        ];
    }

    protected function resolveLogs(Collection $logs, ?array $schedule, CarbonImmutable $date): array
    {
        /** @var Collection<int, AttendanceLog> $orderedLogs */
        $orderedLogs = $logs
            ->sortBy(function (AttendanceLog $log) {
                return $log->clock_in_local?->getTimestamp()
                    ?? $log->clock_out_local?->getTimestamp()
                    ?? $log->created_at?->getTimestamp()
                    ?? 0;
            })
            ->values();

        $segments = [];
        $issues = [];
        $actualClockIn = null;
        $actualClockOut = null;

        foreach ($orderedLogs as $index => $log) {
            $clockIn = $log->clock_in_local;
            $clockOut = $log->clock_out_local;

            if ($clockIn && ($actualClockIn === null || $clockIn->lessThan($actualClockIn))) {
                $actualClockIn = $clockIn;
            }

            if ($clockOut && ($actualClockOut === null || $clockOut->greaterThan($actualClockOut))) {
                $actualClockOut = $clockOut;
            }

            if (($clockIn && ! $clockOut) || (! $clockIn && $clockOut)) {
                $issues[] = 'Incomplete logs require correction.';

                continue;
            }

            if (! $clockIn || ! $clockOut) {
                continue;
            }

            if ($clockOut->lessThanOrEqualTo($clockIn)) {
                $issues[] = 'Invalid log order detected.';

                continue;
            }

            $segments[] = [
                'start' => $clockIn,
                'end' => $clockOut,
                'source_id' => $log->id,
                'index' => $index,
            ];
        }

        $mergedSegments = $this->mergeSegments($segments, $issues);

        if ($schedule && $actualClockOut && $actualClockIn && $actualClockOut->diffInHours($actualClockIn) > 24) {
            $issues[] = 'Rendered hours exceed 24 hours for one attendance day.';
        }

        if (! $schedule && $mergedSegments === [] && $orderedLogs->isNotEmpty()) {
            $issues[] = 'Logs exist but cannot be validated without a complete pair.';
        }

        return [
            'logs' => $orderedLogs,
            'segments' => $mergedSegments,
            'actual_clock_in' => $actualClockIn,
            'actual_clock_out' => $actualClockOut,
            'issues' => array_values(array_unique($issues)),
            'has_multiple_logs' => $orderedLogs->count() > 1,
        ];
    }

    protected function mergeSegments(array $segments, array &$issues): array
    {
        if ($segments === []) {
            return [];
        }

        usort($segments, fn (array $left, array $right) => $left['start']->getTimestamp() <=> $right['start']->getTimestamp());

        $merged = [];

        foreach ($segments as $segment) {
            if ($merged === []) {
                $merged[] = $segment;

                continue;
            }

            $lastIndex = count($merged) - 1;
            $last = $merged[$lastIndex];

            if ($segment['start']->lessThan($last['end'])) {
                $issues[] = 'Overlapping attendance logs were merged to avoid double counting.';
                $merged[$lastIndex]['end'] = $segment['end']->greaterThan($last['end']) ? $segment['end'] : $last['end'];

                continue;
            }

            $merged[] = $segment;
        }

        return $merged;
    }

    protected function resolveApprovedOvertime(CarbonImmutable $date, Collection $overtimeRequests, ?array $schedule): ?array
    {
        /** @var OvertimeRequest|null $request */
        $request = $overtimeRequests
            ->filter(fn (OvertimeRequest $item) => $item->status === 'Approved')
            ->sortByDesc(fn (OvertimeRequest $item) => $item->approved_at?->getTimestamp() ?? 0)
            ->first();

        if (! $request) {
            return null;
        }

        $startTime = $request->start_time ?: ($schedule['time_out'] ?? '00:00:00');
        $endTime = $request->end_time ?: ($schedule['time_out'] ?? '00:30:00');
        $startAt = CarbonImmutable::parse(sprintf('%s %s', $date->format('Y-m-d'), substr((string) $startTime, 0, 8)));
        $endAt = CarbonImmutable::parse(sprintf('%s %s', $date->format('Y-m-d'), substr((string) $endTime, 0, 8)));

        if ($endAt->lessThanOrEqualTo($startAt)) {
            $endAt = $endAt->addDay();
        }

        return [
            'id' => $request->id,
            'requested_minutes' => max((int) round(((float) $request->requested_hours) * 60), 0),
            'start_at' => $startAt,
            'end_at' => $endAt,
            'filing_type' => $request->filing_type,
        ];
    }

    protected function calculateActualWorkedMinutes(array $logResult, ?array $schedule): ?int
    {
        $minutes = $this->sumSegmentMinutes($logResult['segments']);

        if ($minutes === null) {
            return null;
        }

        return max($minutes - $this->calculateAdditionalBreakDeductionMinutes($logResult, $schedule), 0);
    }

    protected function calculateRegularWorkedMinutes(array $logResult, ?array $schedule): ?int
    {
        if (! $schedule || $logResult['segments'] === []) {
            return $logResult['segments'] === [] ? null : 0;
        }

        $minutes = $this->sumOverlapMinutes($logResult['segments'], $schedule['start_at'], $schedule['end_at']);

        return max($minutes - $this->calculateAdditionalBreakDeductionMinutes($logResult, $schedule), 0);
    }

    protected function calculateLateMinutes(array $logResult, ?array $schedule, ?array $leave): int
    {
        if (! $schedule || ! $logResult['actual_clock_in'] || $leave !== null) {
            return 0;
        }

        $graceStart = $schedule['start_at']->addMinutes((int) $schedule['grace_period_minutes']);

        if ($logResult['actual_clock_in']->lessThanOrEqualTo($graceStart)) {
            return 0;
        }

        return max($graceStart->diffInMinutes($logResult['actual_clock_in']), 0);
    }

    protected function calculateUndertimeMinutes(array $logResult, ?array $schedule, ?array $leave): int
    {
        if (! $schedule || ! $logResult['actual_clock_out']) {
            return 0;
        }

        $expectedEnd = $schedule['end_at'];
        $leaveMinutes = $leave['minutes'] ?? 0;

        if ($leaveMinutes > 0) {
            $expectedEnd = $expectedEnd->subMinutes(min($leaveMinutes, $schedule['scheduled_minutes']));
        }

        if ($logResult['actual_clock_out']->greaterThanOrEqualTo($expectedEnd)) {
            return 0;
        }

        return max($logResult['actual_clock_out']->diffInMinutes($expectedEnd), 0);
    }

    protected function calculateOvertimeMinutes(array $logResult, ?array $schedule, ?array $approvedOvertime): int
    {
        if (! $approvedOvertime || $logResult['segments'] === []) {
            return 0;
        }

        $minutes = $this->sumOverlapMinutes(
            $logResult['segments'],
            $approvedOvertime['start_at'],
            $approvedOvertime['end_at'],
        );

        if ($schedule) {
            $scheduledOverlap = $this->sumOverlapMinutes(
                [['start' => $approvedOvertime['start_at'], 'end' => $approvedOvertime['end_at']]],
                $schedule['start_at'],
                $schedule['end_at'],
            );

            $minutes = max($minutes - $scheduledOverlap, 0);
        }

        return min($minutes, $approvedOvertime['requested_minutes']);
    }

    protected function calculateBreakDeductionMinutes(array $logResult, ?array $schedule): int
    {
        if (! $schedule) {
            return 0;
        }

        return $this->calculateAdditionalBreakDeductionMinutes($logResult, $schedule);
    }

    protected function calculateAdditionalBreakDeductionMinutes(array $logResult, ?array $schedule): int
    {
        if (! $schedule || $logResult['segments'] === []) {
            return 0;
        }

        // Only auto-deduct unpaid breaks when the attendance is one continuous span.
        if (count($logResult['segments']) > 1) {
            return 0;
        }

        return max((int) ($schedule['unpaid_break_minutes'] ?? 0), 0);
    }

    protected function expectedMinutesForDay(?array $schedule, ?array $leave, array $dayType): int
    {
        if (! $schedule || $dayType['is_holiday'] || $dayType['is_rest_day']) {
            return 0;
        }

        return max($schedule['scheduled_minutes'] - (int) ($leave['minutes'] ?? 0), 0);
    }

    protected function isAbsent(
        ?array $schedule,
        ?array $leave,
        array $dayType,
        int $requiredMinutes,
        ?int $actualWorkedMinutes,
        bool $hasAttendance,
    ): bool {
        if (! $schedule || $leave !== null || $dayType['is_holiday'] || $dayType['is_rest_day']) {
            return false;
        }

        if ($hasAttendance) {
            return false;
        }

        return $requiredMinutes > 0 && ($actualWorkedMinutes ?? 0) === 0;
    }

    protected function buildAnnotations(
        array $dayType,
        ?array $schedule,
        ?array $leave,
        array $logResult,
        int $lateMinutes,
        int $undertimeMinutes,
        int $overtimeMinutes,
        bool $absent,
        ?array $approvedOvertime,
        array $holidayPay,
    ): array {
        $items = [[
            'code' => $dayType['code'],
            'label' => $dayType['label'],
            'tone' => $dayType['tone'],
        ]];

        if ($leave) {
            $items[] = [
                'code' => $leave['code'],
                'label' => $leave['label'],
                'tone' => 'leave',
            ];
        }

        if (! $schedule && ($logResult['actual_clock_in'] || $logResult['actual_clock_out'])) {
            $items[] = [
                'code' => 'NWS',
                'label' => 'No Work Schedule',
                'tone' => 'secondary',
            ];
        }

        if ($lateMinutes > 0) {
            $items[] = [
                'code' => 'LT',
                'label' => 'Late',
                'tone' => 'late',
            ];
        }

        if ($undertimeMinutes > 0) {
            $items[] = [
                'code' => 'UT',
                'label' => 'Undertime',
                'tone' => 'warning',
            ];
        }

        if ($overtimeMinutes > 0) {
            $items[] = [
                'code' => 'OT',
                'label' => 'Overtime',
                'tone' => 'overtime',
            ];
        } elseif ($approvedOvertime === null && $schedule && $logResult['actual_clock_out'] && $logResult['actual_clock_out']->greaterThan($schedule['end_at'])) {
            $items[] = [
                'code' => 'XH',
                'label' => 'OT Without Request',
                'tone' => 'secondary',
            ];
        }

        if ($absent) {
            $items[] = [
                'code' => 'ABS',
                'label' => 'Absent',
                'tone' => 'destructive',
            ];
        }

        if (($holidayPay['holiday_pay_amount'] ?? 0) > 0) {
            $items[] = [
                'code' => 'HP',
                'label' => 'Holiday Pay',
                'tone' => 'success',
            ];
        }

        if (($holidayPay['holiday_pay_multiplier'] ?? 0) >= 2) {
            $items[] = [
                'code' => 'DP',
                'label' => 'Double Pay',
                'tone' => 'success',
            ];
        }

        if ($logResult['has_multiple_logs']) {
            $items[] = [
                'code' => 'ML',
                'label' => 'Multiple Logs',
                'tone' => 'outline',
            ];
        }

        if ($logResult['issues'] !== []) {
            $items[] = [
                'code' => 'COR',
                'label' => 'Needs Correction',
                'tone' => 'warning',
            ];
        }

        return collect($items)->unique('code')->values()->all();
    }

    protected function buildNotes(
        ?array $schedule,
        array $dayType,
        ?array $leave,
        array $logResult,
        int $lateMinutes,
        int $undertimeMinutes,
        int $overtimeMinutes,
        bool $absent,
        array $holidayPay,
    ): array {
        $notes = [];

        if ($leave) {
            $notes[] = sprintf('Approved leave: %s.', $leave['label']);
        }

        if (! $schedule && ($logResult['actual_clock_in'] || $logResult['actual_clock_out'])) {
            $notes[] = 'Attendance exists without an assigned work schedule.';
        }

        if ($lateMinutes > 0) {
            $notes[] = sprintf('Late by %d minute%s.', $lateMinutes, $lateMinutes === 1 ? '' : 's');
        }

        if ($undertimeMinutes > 0) {
            $notes[] = sprintf('Undertime by %d minute%s.', $undertimeMinutes, $undertimeMinutes === 1 ? '' : 's');
        }

        if ($overtimeMinutes > 0) {
            $notes[] = sprintf('Approved overtime rendered for %d minute%s.', $overtimeMinutes, $overtimeMinutes === 1 ? '' : 's');
        }

        if (($holidayPay['holiday_pay_amount'] ?? 0) > 0) {
            $notes[] = sprintf(
                'Holiday pay computed using %s multiplier%s.',
                $holidayPay['holiday_pay_multiplier'] ?? $holidayPay['holiday_unworked_multiplier'] ?? 0,
                ($holidayPay['holiday_overtime_amount'] ?? 0) > 0 ? ' plus holiday overtime premium' : '',
            );
        }

        if ($absent) {
            $notes[] = 'Employee is absent for this scheduled workday.';
        }

        if ($dayType['is_rest_day'] && ($logResult['actual_clock_in'] || $logResult['actual_clock_out'])) {
            $notes[] = 'Attendance rendered on a rest day.';
        }

        foreach ($logResult['issues'] as $issue) {
            $notes[] = $issue;
        }

        return array_values(array_unique($notes));
    }

    protected function resolveTone(array $annotations, bool $absent, array $logResult): string
    {
        if ($absent) {
            return 'destructive';
        }

        if ($logResult['issues'] !== []) {
            return 'warning';
        }

        return $annotations[0]['tone'] ?? 'default';
    }

    protected function buildValidationWarnings(array $logResult, ?array $schedule, bool $hasAttendance): array
    {
        $warnings = $logResult['issues'];

        if (! $schedule && $hasAttendance) {
            $warnings[] = 'Please add a work schedule or review the attendance record.';
        }

        return array_values(array_unique($warnings));
    }

    protected function buildValidationIssues(
        Employee $employee,
        CarbonImmutable $date,
        array $logResult,
        ?array $schedule,
        bool $hasAttendance,
    ): array {
        $issues = collect($logResult['issues'])->map(function (string $issue) use ($employee, $date) {
            return sprintf(
                '%s (%s) - %s: %s',
                $employee->full_name,
                $employee->employee_code,
                $date->format('M d, Y'),
                $issue,
            );
        })->all();

        if (! $schedule && $hasAttendance) {
            $issues[] = sprintf(
                '%s (%s) - %s: Attendance exists without a work schedule.',
                $employee->full_name,
                $employee->employee_code,
                $date->format('M d, Y'),
            );
        }

        if (($schedule['matching_assignment_count'] ?? 0) > 1) {
            $issues[] = sprintf(
                '%s (%s) - %s: Multiple schedule assignments overlap on this day.',
                $employee->full_name,
                $employee->employee_code,
                $date->format('M d, Y'),
            );
        }

        return array_values(array_unique($issues));
    }

    protected function buildSummary(Collection $rows): array
    {
        return [
            'present_days' => $rows->filter(fn (array $row) => $row['actual_clock_in'] !== null)->count(),
            'leave_days' => $rows->filter(fn (array $row) => $row['leave'] !== null)->count(),
            'late_days' => $rows->filter(fn (array $row) => (int) ($row['late_minutes'] ?? 0) > 0)->count(),
            'half_days' => $rows->filter(fn (array $row) => $this->isHalfDay($row))->count(),
            'overtime_days' => $rows->filter(fn (array $row) => (int) ($row['overtime_minutes'] ?? 0) > 0)->count(),
            'worked_minutes' => (int) $rows->sum(fn (array $row) => (int) ($row['worked_minutes'] ?? 0)),
            'regular_minutes' => (int) $rows->sum(fn (array $row) => (int) ($row['regular_minutes'] ?? 0)),
            'late_minutes' => (int) $rows->sum(fn (array $row) => (int) ($row['late_minutes'] ?? 0)),
            'undertime_minutes' => (int) $rows->sum(fn (array $row) => (int) ($row['undertime_minutes'] ?? 0)),
            'overtime_minutes' => (int) $rows->sum(fn (array $row) => (int) ($row['overtime_minutes'] ?? 0)),
            'break_minutes' => (int) $rows->sum(fn (array $row) => (int) ($row['break_minutes'] ?? 0)),
            'absent_days' => $rows->filter(fn (array $row) => (bool) ($row['absent'] ?? false))->count(),
            'holiday_pay_minutes' => (int) $rows->sum(fn (array $row) => (int) ($row['holiday_payable_minutes'] ?? 0)),
            'holiday_pay_amount' => round((float) $rows->sum(fn (array $row) => (float) ($row['holiday_pay_amount'] ?? 0)), 2),
            'holiday_overtime_amount' => round((float) $rows->sum(fn (array $row) => (float) ($row['holiday_overtime_amount'] ?? 0)), 2),
        ];
    }

    protected function isHalfDay(array $row): bool
    {
        $regularMinutes = (int) ($row['regular_minutes'] ?? 0);

        if (! $row['schedule_start'] || ! $row['schedule_end']) {
            return false;
        }

        $start = CarbonImmutable::parse($row['schedule_start']);
        $end = CarbonImmutable::parse($row['schedule_end']);
        $scheduledMinutes = $start->diffInMinutes($end);

        return $scheduledMinutes > 0 && $regularMinutes > 0 && $regularMinutes <= (int) floor($scheduledMinutes / 2);
    }

    protected function buildStatus(
        bool $absent,
        ?array $leave,
        array $logResult,
        ?array $schedule,
        bool $hasAttendance,
    ): string {
        if ($absent) {
            return 'absent';
        }

        if ($leave) {
            return $leave['is_partial'] ? 'partial_leave' : 'leave';
        }

        if ($logResult['issues'] !== []) {
            return 'needs_correction';
        }

        if (! $schedule && ! $hasAttendance) {
            return 'no_schedule';
        }

        if (! $schedule && $hasAttendance) {
            return 'attendance_without_schedule';
        }

        if ($hasAttendance) {
            return 'present';
        }

        return 'scheduled';
    }

    protected function sumSegmentMinutes(array $segments): ?int
    {
        if ($segments === []) {
            return null;
        }

        return (int) collect($segments)->sum(fn (array $segment) => $segment['start']->diffInMinutes($segment['end']));
    }

    protected function sumOverlapMinutes(array $segments, CarbonImmutable $rangeStart, CarbonImmutable $rangeEnd): int
    {
        return (int) collect($segments)->sum(function (array $segment) use ($rangeStart, $rangeEnd) {
            $start = $segment['start']->greaterThan($rangeStart) ? $segment['start'] : $rangeStart;
            $end = $segment['end']->lessThan($rangeEnd) ? $segment['end'] : $rangeEnd;

            return $end->greaterThan($start) ? $start->diffInMinutes($end) : 0;
        });
    }

    protected function minutesToDecimalHours(?int $minutes): ?float
    {
        if ($minutes === null) {
            return null;
        }

        return round($minutes / 60, 2);
    }

    protected function formatHours(?int $minutes): ?string
    {
        if ($minutes === null) {
            return null;
        }

        return number_format($minutes / 60, 2, '.', '');
    }

    protected function formatCurrency(?float $amount): ?string
    {
        if ($amount === null) {
            return null;
        }

        return number_format($amount, 2, '.', '');
    }
}
