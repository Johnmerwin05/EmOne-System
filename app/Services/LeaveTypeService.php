<?php

namespace App\Services;

use App\Http\Resources\LeaveTypeResource;
use App\Models\LeaveType;
use Illuminate\Support\Facades\Cache;

class LeaveTypeService
{
    protected const OPTIONS_CACHE_KEY = 'leave_types:options';

    public function paginatedList(string $search = '', int $perPage = 10, int $page = 1): array
    {
        $leaveTypes = LeaveType::query()
            ->search($search)
            ->orderBy('leave_type_name')
            ->paginate($perPage, ['*'], 'page', $page);

        return [
            'data' => LeaveTypeResource::collection($leaveTypes->getCollection())->resolve(),
            'meta' => [
                'current_page' => $leaveTypes->currentPage(),
                'last_page' => $leaveTypes->lastPage(),
                'per_page' => $leaveTypes->perPage(),
                'total' => $leaveTypes->total(),
                'from' => $leaveTypes->firstItem(),
                'to' => $leaveTypes->lastItem(),
            ],
            'filters' => [
                'search' => $search,
            ],
        ];
    }

    public function options(): array
    {
        return Cache::remember(
            self::OPTIONS_CACHE_KEY,
            now()->addMinutes(15),
            fn () => LeaveType::query()
                ->orderBy('leave_type_name')
                ->get([
                    'id',
                    'leave_type_code',
                    'leave_type_name',
                    'default_allocation',
                    'allocation_type',
                    'accrual_rate',
                    'yearly_cap',
                    'accrual_start_policy',
                    'reset_cycle',
                    'carry_over_policy',
                ])
                ->map(fn (LeaveType $leaveType) => [
                    'id' => $leaveType->id,
                    'label' => $leaveType->leave_type_name,
                    'leave_type_code' => $leaveType->leave_type_code,
                    'default_allocation' => $leaveType->default_allocation !== null ? (float) $leaveType->default_allocation : null,
                    'allocation_type' => $leaveType->allocation_type,
                    'accrual_rate' => $leaveType->accrual_rate !== null ? (float) $leaveType->accrual_rate : null,
                    'yearly_cap' => $leaveType->yearly_cap !== null ? (float) $leaveType->yearly_cap : null,
                    'accrual_start_policy' => $leaveType->accrual_start_policy,
                    'reset_cycle' => $leaveType->reset_cycle,
                    'carry_over_policy' => $leaveType->carry_over_policy,
                ])
                ->values()
                ->all(),
        );
    }

    public function create(array $data): LeaveType
    {
        $leaveType = LeaveType::query()->create($data);
        $this->forgetCachedOptions();

        return $leaveType;
    }

    public function update(LeaveType $leaveType, array $data): LeaveType
    {
        $leaveType->update($data);
        $this->forgetCachedOptions();

        return $leaveType->refresh();
    }

    public function delete(LeaveType $leaveType): void
    {
        $leaveType->delete();
        $this->forgetCachedOptions();
    }

    protected function forgetCachedOptions(): void
    {
        Cache::forget(self::OPTIONS_CACHE_KEY);
    }
}
