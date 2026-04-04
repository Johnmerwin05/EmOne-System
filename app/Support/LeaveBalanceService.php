<?php

namespace App\Support;

use App\Models\Employee;
use App\Models\EmployeeLeaveBalance;
use App\Models\LeaveRequest;
use App\Models\LeaveType;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;

class LeaveBalanceService
{
    public function deductionAmount(LeaveType $leaveType, float $requestedDays): float
    {
        $requestedDays = max(0, $requestedDays);
        $multiplier = (float) ($leaveType->accrual_rate ?? 0);

        if ($multiplier <= 0) {
            $multiplier = 1.0;
        }

        return round($requestedDays * $multiplier, 2);
    }

    public function summaryForEmployee(Employee $employee, ?CarbonImmutable $asOf = null): array
    {
        $asOf = ($asOf ?? CarbonImmutable::now())->startOfDay();

        return Cache::remember(
            $this->summaryCacheKey($employee, $asOf),
            now()->addMinutes(10),
            fn () => $this->syncEmployeeBalances($employee, $asOf),
        );
    }

    public function forgetEmployeeSummary(Employee $employee, ?CarbonImmutable $asOf = null): void
    {
        if ($asOf) {
            Cache::forget($this->summaryCacheKey($employee, $asOf->startOfDay()));

            return;
        }

        $today = CarbonImmutable::now()->startOfDay();

        Cache::forget($this->summaryCacheKey($employee, $today));
        Cache::forget($this->summaryCacheKey($employee, $today->subDay()));
        Cache::forget($this->summaryCacheKey($employee, $today->addDay()));
    }

    public function syncEmployeeBalances(Employee $employee, ?CarbonImmutable $asOf = null): array
    {
        $asOf = ($asOf ?? CarbonImmutable::now())->startOfDay();
        $leaveTypes = LeaveType::query()
            ->orderBy('leave_type_name')
            ->get();
        $approvedRequests = $this->approvedRequestsByLeaveType($employee, $leaveTypes, $asOf);

        $items = $leaveTypes
            ->map(
                fn (LeaveType $leaveType) => $this->persistBalanceSnapshot(
                    $employee,
                    $leaveType,
                    $asOf,
                    $approvedRequests->get($leaveType->id, collect()),
                )
            )
            ->values()
            ->all();

        return [
            'items' => $items,
            'vacation_leave_balance' => $this->findNamedBalance($items, 'Vacation Leave'),
            'sick_leave_balance' => $this->findNamedBalance($items, 'Sick Leave'),
        ];
    }

    public function availableBalance(Employee $employee, LeaveType|string $leaveType, ?CarbonImmutable $asOf = null): float
    {
        $leaveTypeModel = $leaveType instanceof LeaveType
            ? $leaveType
            : LeaveType::query()->where('leave_type_name', $leaveType)->firstOrFail();

        $summary = $this->summaryForEmployee($employee, $asOf);
        $match = Collection::make($summary['items'])->first(fn (array $item) => (int) $item['leave_type_id'] === (int) $leaveTypeModel->id);

        return $match['available'] ?? 0.0;
    }

    public function deductApprovedLeave(LeaveRequest $leaveRequest, ?CarbonImmutable $asOf = null): EmployeeLeaveBalance
    {
        $leaveRequest->loadMissing('employee', 'leaveType');
        $leaveType = $leaveRequest->leaveType
            ?? LeaveType::query()->findOrFail((int) $leaveRequest->leave_type_id);
        $snapshot = $this->persistBalanceSnapshot(
            $leaveRequest->employee,
            $leaveType,
            ($asOf ?? CarbonImmutable::now())->startOfDay(),
        );
        $this->forgetEmployeeSummary($leaveRequest->employee, $asOf);

        return EmployeeLeaveBalance::query()->findOrFail((int) $snapshot['record_id']);
    }

    public function balanceRecord(Employee $employee, LeaveType $leaveType, ?CarbonImmutable $asOf = null): EmployeeLeaveBalance
    {
        $this->summaryForEmployee($employee, $asOf);

        return EmployeeLeaveBalance::query()->where('employee_id', $employee->id)->where('leave_type_id', $leaveType->id)->firstOrFail();
    }

    protected function summaryCacheKey(Employee $employee, CarbonImmutable $asOf): string
    {
        return sprintf('leave_balance_summary:%d:%s', $employee->id, $asOf->toDateString());
    }

    protected function persistBalanceSnapshot(
        Employee $employee,
        LeaveType $leaveType,
        CarbonImmutable $asOf,
        Collection $approvedRequests = new Collection()
    ): array
    {
        $snapshot = $this->calculateSnapshot($employee, $leaveType, $asOf, $approvedRequests);
        $balance = EmployeeLeaveBalance::query()->updateOrCreate(
            [
                'employee_id' => $employee->id,
                'leave_type_id' => $leaveType->id,
            ],
            [
                'balance' => $snapshot['available'],
                'accrued_balance' => $snapshot['earned'],
                'used_balance' => $snapshot['used'],
                'last_accrual_date' => $snapshot['last_accrual_date'],
            ],
        );

        return [
            'record_id' => $balance->id,
            ...$snapshot,
        ];
    }

    protected function calculateSnapshot(
        Employee $employee,
        LeaveType $leaveType,
        CarbonImmutable $asOf,
        Collection $approvedRequests = new Collection()
    ): array
    {
        $eligibilityStart = $this->eligibilityStart($employee, $leaveType);

        if (! $eligibilityStart || $asOf->lt($eligibilityStart)) {
            return [
                'leave_type_id' => $leaveType->id,
                'leave_type_code' => $leaveType->leave_type_code,
                'leave_type_name' => $leaveType->leave_type_name,
                'eligible_from' => $eligibilityStart?->toDateString(),
                'cycle_start' => null,
                'earned' => 0.0,
                'used' => 0.0,
                'available' => 0.0,
                'last_accrual_date' => null,
            ];
        }

        $cycleStart = $this->cycleStart($eligibilityStart, $asOf, $leaveType);
        $earned = $leaveType->carry_over_policy === 'full'
            ? $this->earnedAcrossCycles($leaveType, $eligibilityStart, $asOf)
            : $this->earnedWithinWindow($leaveType, $cycleStart, $asOf);
        $used = $this->approvedDaysWithinWindow(
            $leaveType,
            $leaveType->carry_over_policy === 'full' ? $eligibilityStart : $cycleStart,
            $asOf,
            $approvedRequests,
        );

        return [
            'leave_type_id' => $leaveType->id,
            'leave_type_code' => $leaveType->leave_type_code,
            'leave_type_name' => $leaveType->leave_type_name,
            'eligible_from' => $eligibilityStart->toDateString(),
            'cycle_start' => $cycleStart->toDateString(),
            'earned' => round($earned, 2),
            'used' => round($used, 2),
            'available' => round(max(0, $earned - $used), 2),
            'last_accrual_date' => $this->lastAccrualDate($leaveType, $cycleStart, $asOf)?->toDateString(),
        ];
    }

    protected function eligibilityStart(Employee $employee, LeaveType $leaveType): ?CarbonImmutable
    {
        if (! $employee->hire_date) {
            return null;
        }

        $hireDate = CarbonImmutable::parse($employee->hire_date)->startOfDay();

        return $leaveType->accrual_start_policy === 'after_1_year'
            ? $hireDate->addYear()
            : $hireDate;
    }

    protected function cycleStart(CarbonImmutable $eligibilityStart, CarbonImmutable $asOf, LeaveType $leaveType): CarbonImmutable
    {
        if ($leaveType->reset_cycle !== 'yearly') {
            return $eligibilityStart;
        }

        $yearStart = CarbonImmutable::create($asOf->year, 1, 1)->startOfDay();

        return $eligibilityStart->gt($yearStart) ? $eligibilityStart : $yearStart;
    }

    protected function earnedAcrossCycles(LeaveType $leaveType, CarbonImmutable $eligibilityStart, CarbonImmutable $asOf): float
    {
        if ($leaveType->reset_cycle !== 'yearly') {
            return $this->earnedWithinWindow($leaveType, $eligibilityStart, $asOf);
        }

        $total = 0.0;
        $year = $eligibilityStart->year;

        while ($year <= $asOf->year) {
            $cycleStart = CarbonImmutable::create($year, 1, 1)->startOfDay();
            $windowStart = $cycleStart->lt($eligibilityStart) ? $eligibilityStart : $cycleStart;
            $windowEnd = $year === $asOf->year
                ? $asOf
                : CarbonImmutable::create($year, 12, 31)->endOfDay();

            if ($windowEnd->gte($windowStart)) {
                $total += $this->earnedWithinWindow($leaveType, $windowStart, $windowEnd);
            }

            $year++;
        }

        return $total;
    }

    protected function earnedWithinWindow(LeaveType $leaveType, CarbonImmutable $windowStart, CarbonImmutable $asOf): float
    {
        if ($asOf->lt($windowStart)) {
            return 0.0;
        }

        $earned = match ($leaveType->allocation_type) {
            'yearly' => (float) ($leaveType->yearly_cap ?? $leaveType->default_allocation ?? 0),
            'custom' => (float) ($leaveType->default_allocation ?? $leaveType->yearly_cap ?? 0),
            default => $this->monthlyAccrual($leaveType, $windowStart, $asOf),
        };

        if ($leaveType->yearly_cap !== null) {
            $earned = min($earned, (float) $leaveType->yearly_cap);
        }

        return round($earned, 2);
    }

    protected function monthlyAccrual(LeaveType $leaveType, CarbonImmutable $windowStart, CarbonImmutable $asOf): float
    {
        $rate = (float) ($leaveType->accrual_rate ?? 0);

        if ($rate <= 0) {
            return 0.0;
        }

        $months = (int) $windowStart->startOfMonth()->diffInMonths($asOf->startOfMonth());

        return max(0, $months) * $rate;
    }

    protected function approvedDaysWithinWindow(
        LeaveType $leaveType,
        CarbonImmutable $from,
        CarbonImmutable $to,
        Collection $approvedRequests
    ): float
    {
        return round(
            $approvedRequests
                ->filter(function (array $leaveRequest) use ($from, $to) {
                    $effectiveDate = $leaveRequest['effective_date'];

                    return $effectiveDate->betweenIncluded($from, $to);
                })
                ->sum(
                    fn (array $leaveRequest) => $this->deductionAmount($leaveType, (float) $leaveRequest['number_of_days'])
                ),
            2,
        );
    }

    protected function approvedRequestsByLeaveType(
        Employee $employee,
        EloquentCollection $leaveTypes,
        CarbonImmutable $asOf
    ): Collection {
        $windowStarts = $leaveTypes
            ->map(function (LeaveType $leaveType) use ($employee, $asOf) {
                $eligibilityStart = $this->eligibilityStart($employee, $leaveType);

                if (! $eligibilityStart || $asOf->lt($eligibilityStart)) {
                    return null;
                }

                return $leaveType->carry_over_policy === 'full'
                    ? $eligibilityStart
                    : $this->cycleStart($eligibilityStart, $asOf, $leaveType);
            })
            ->filter();

        $earliestWindowStart = $windowStarts->min();

        if (! $earliestWindowStart instanceof CarbonImmutable) {
            return collect();
        }

        return LeaveRequest::query()
            ->where('employee_id', $employee->id)
            ->where('status', 'Approved')
            ->where(function ($query) use ($earliestWindowStart, $asOf) {
                $query
                    ->whereBetween('approved_at', [
                        $earliestWindowStart->toDateTimeString(),
                        $asOf->endOfDay()->toDateTimeString(),
                    ])
                    ->orWhere(function ($fallbackQuery) use ($earliestWindowStart, $asOf) {
                        $fallbackQuery
                            ->whereNull('approved_at')
                            ->whereBetween('start_date', [
                                $earliestWindowStart->toDateString(),
                                $asOf->toDateString(),
                            ]);
                    });
            })
            ->get([
                'leave_type_id',
                'start_date',
                'approved_at',
                'number_of_days',
            ])
            ->map(function (LeaveRequest $leaveRequest) {
                return [
                    'leave_type_id' => (int) $leaveRequest->leave_type_id,
                    'effective_date' => ($leaveRequest->approved_at
                        ? CarbonImmutable::parse($leaveRequest->approved_at)
                        : CarbonImmutable::parse($leaveRequest->start_date))
                        ->startOfDay(),
                    'number_of_days' => (float) $leaveRequest->number_of_days,
                ];
            })
            ->groupBy('leave_type_id');
    }

    protected function lastAccrualDate(LeaveType $leaveType, CarbonImmutable $cycleStart, CarbonImmutable $asOf): ?CarbonImmutable
    {
        return match ($leaveType->allocation_type) {
            'monthly' => $asOf->startOfMonth(),
            'yearly' => $cycleStart,
            default => null,
        };
    }

    protected function findNamedBalance(array $items, string $name): float
    {
        $match = Collection::make($items)->first(fn (array $item) => strtolower($item['leave_type_name']) === strtolower($name));

        return $match['available'] ?? 0.0;
    }
}
