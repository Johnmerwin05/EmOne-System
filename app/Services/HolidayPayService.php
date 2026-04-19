<?php

namespace App\Services;

use App\Models\Employee;
use App\Models\SystemSetting;
use Illuminate\Support\Arr;

class HolidayPayService
{
    public function settings(): array
    {
        $defaults = SystemSetting::defaultHolidayPayRules();
        $configured = SystemSetting::current()->holiday_pay_rules ?? [];

        return $this->mergeRecursive($defaults, is_array($configured) ? $configured : []);
    }

    public function resolveRule(array $dayType): ?array
    {
        $ruleKey = $dayType['rule_key'] ?? null;

        if (! $ruleKey) {
            return null;
        }

        $rule = Arr::get($this->settings(), "rules.{$ruleKey}");

        return is_array($rule) && ($rule['active'] ?? true) ? $rule : null;
    }

    public function calculate(
        Employee $employee,
        array $dayType,
        ?array $schedule,
        ?array $leave,
        ?int $workedMinutes,
        ?int $regularMinutes,
        int $overtimeMinutes,
        bool $hasAttendance,
    ): array {
        $settings = $this->settings();
        $rule = $this->resolveRule($dayType);
        $basicHoursPerDay = max((int) Arr::get($settings, 'meta.basic_hours_per_day', 8), 1);
        $basicMinutesPerDay = $basicHoursPerDay * 60;
        $dailyRateDivisor = max((float) Arr::get($settings, 'meta.daily_rate_divisor', 26), 1);
        $dailyRate = $this->dailyRate($employee, $dailyRateDivisor);
        $hourlyRate = $dailyRate / $basicHoursPerDay;

        $holidayPayableMinutes = 0;
        $holidayPayAmount = 0.0;
        $holidayOvertimeAmount = 0.0;
        $holidayOvertimeMultiplier = null;
        $workedMultiplier = null;
        $unworkedMultiplier = null;
        $restDayPremiumMultiplier = null;

        if (! $rule) {
            return $this->emptyResult($dailyRate, $hourlyRate);
        }

        $isRestDay = (bool) ($dayType['is_rest_day'] ?? false);
        $requiresSchedule = (bool) ($rule['schedule_required'] ?? false);
        $scheduleQualified = ! $requiresSchedule || $schedule !== null;
        $workedBaseMinutes = min(
            (int) (($schedule !== null ? $regularMinutes : $workedMinutes) ?? 0),
            $basicMinutesPerDay,
        );

        if ($hasAttendance && $workedBaseMinutes > 0 && $scheduleQualified) {
            $workedMultiplier = $isRestDay
                ? (float) ($rule['rest_day_worked_multiplier'] ?? $rule['worked_multiplier'] ?? 1.0)
                : (float) ($rule['worked_multiplier'] ?? 1.0);
            $holidayPayableMinutes = $workedBaseMinutes;
            $holidayPayAmount = round(($hourlyRate * ($holidayPayableMinutes / 60)) * $workedMultiplier, 2);
        }

        if (! $hasAttendance && $leave === null && $scheduleQualified) {
            $countsAsPaidDay = (bool) ($rule['counts_as_paid_day_without_logs'] ?? false);
            $unworkedMultiplier = (float) ($rule['unworked_multiplier'] ?? 0.0);

            if ($countsAsPaidDay && $unworkedMultiplier > 0) {
                $holidayPayableMinutes = $basicMinutesPerDay;
                $holidayPayAmount = round($dailyRate * $unworkedMultiplier, 2);
            }
        }

        if ($overtimeMinutes > 0 && $scheduleQualified) {
            $holidayOvertimeMultiplier = $isRestDay
                ? (float) ($rule['rest_day_overtime_multiplier'] ?? $rule['overtime_multiplier'] ?? 1.25)
                : (float) ($rule['overtime_multiplier'] ?? 1.25);
            $holidayOvertimeAmount = round(($hourlyRate * ($overtimeMinutes / 60)) * $holidayOvertimeMultiplier, 2);
        }

        if ($isRestDay && $workedMultiplier !== null) {
            $baseWorkedMultiplier = (float) ($rule['worked_multiplier'] ?? 1.0);
            $restDayPremiumMultiplier = max($workedMultiplier - $baseWorkedMultiplier, 0);
        }

        return [
            'rule_key' => $dayType['rule_key'],
            'holiday_code' => $rule['code'] ?? $dayType['code'] ?? null,
            'holiday_description' => $rule['description'] ?? null,
            'daily_rate' => round($dailyRate, 2),
            'hourly_rate' => round($hourlyRate, 2),
            'holiday_payable_minutes' => $holidayPayableMinutes,
            'holiday_payable_hours' => round($holidayPayableMinutes / 60, 2),
            'holiday_pay_multiplier' => $workedMultiplier,
            'holiday_unworked_multiplier' => $unworkedMultiplier,
            'holiday_pay_amount' => $holidayPayAmount,
            'holiday_overtime_multiplier' => $holidayOvertimeMultiplier,
            'holiday_overtime_amount' => $holidayOvertimeAmount,
            'rest_day_premium_multiplier' => $restDayPremiumMultiplier,
            'counts_as_paid_day_without_logs' => (bool) ($rule['counts_as_paid_day_without_logs'] ?? false),
            'no_work_no_pay' => (bool) ($rule['no_work_no_pay'] ?? false),
            'schedule_required' => (bool) ($rule['schedule_required'] ?? false),
        ];
    }

    protected function dailyRate(Employee $employee, float $divisor): float
    {
        return round(((float) ($employee->salary ?? 0)) / $divisor, 2);
    }

    protected function emptyResult(float $dailyRate, float $hourlyRate): array
    {
        return [
            'rule_key' => null,
            'holiday_code' => null,
            'holiday_description' => null,
            'daily_rate' => round($dailyRate, 2),
            'hourly_rate' => round($hourlyRate, 2),
            'holiday_payable_minutes' => 0,
            'holiday_payable_hours' => 0.0,
            'holiday_pay_multiplier' => null,
            'holiday_unworked_multiplier' => null,
            'holiday_pay_amount' => 0.0,
            'holiday_overtime_multiplier' => null,
            'holiday_overtime_amount' => 0.0,
            'rest_day_premium_multiplier' => null,
            'counts_as_paid_day_without_logs' => false,
            'no_work_no_pay' => false,
            'schedule_required' => false,
        ];
    }

    protected function mergeRecursive(array $defaults, array $configured): array
    {
        foreach ($configured as $key => $value) {
            if (is_array($value) && isset($defaults[$key]) && is_array($defaults[$key])) {
                $defaults[$key] = $this->mergeRecursive($defaults[$key], $value);
            } else {
                $defaults[$key] = $value;
            }
        }

        return $defaults;
    }
}
