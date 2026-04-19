<?php

namespace App\Services;

use App\Services\LeaveRequestService;
use App\Services\OvertimeRequestService;
use App\Models\User;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Collection;

class PortalApprovalService
{
    public function __construct(
        protected LeaveRequestService $leaveRequestService,
        protected OvertimeRequestService $overtimeRequestService,
    ) {}

    public function listForUser(User $user, array $filters, int $perPage = 10, int $page = 1): array
    {
        $leavePayload = $this->leaveRequestService->listApprovalsForUser($user, $filters, 1000, 1);
        $overtimeItems = $this->overtimeRequestService->approvalItemsForUser($user, $filters);

        $items = Collection::make($leavePayload['data'])
            ->concat($overtimeItems)
            ->when($filters['status'] !== '', fn (Collection $collection) => $collection->where('status', $filters['status']))
            ->when($filters['request_type'] !== '', fn (Collection $collection) => $collection->where('request_type', $filters['request_type']))
            ->sortByDesc(fn (array $item) => $item['submitted_at'] ?? $item['created_at'] ?? '')
            ->values();

        $paginated = new LengthAwarePaginator(
            $items->forPage($page, $perPage)->values(),
            $items->count(),
            $perPage,
            $page,
        );

        $statusCounts = $items->countBy('status');

        return [
            'data' => $paginated->items(),
            'meta' => [
                'current_page' => $paginated->currentPage(),
                'last_page' => $paginated->lastPage(),
                'per_page' => $paginated->perPage(),
                'total' => $paginated->total(),
                'from' => $paginated->firstItem(),
                'to' => $paginated->lastItem(),
            ],
            'filters' => $filters,
            'options' => [
                'statuses' => ['Pending', 'Approved', 'Rejected'],
                'request_types' => [
                    ['value' => 'leave', 'label' => 'Leave Request'],
                    ['value' => 'overtime', 'label' => 'OT Request'],
                ],
            ],
            'summary' => [
                'pending' => (int) ($statusCounts['Pending'] ?? 0),
                'approved' => (int) ($statusCounts['Approved'] ?? 0),
                'rejected' => (int) ($statusCounts['Rejected'] ?? 0),
                'actionable' => $items
                    ->where('status', 'Pending')
                    ->filter(fn (array $item) => (bool) data_get($item, 'actions.can_decide'))
                    ->count(),
            ],
            'permissions' => $leavePayload['permissions'],
            'polling' => [
                'interval_ms' => 45000,
            ],
            'sources' => [
                'leave_enabled' => true,
                'overtime_enabled' => true,
            ],
        ];
    }

    public function initialPayload(User $user): array
    {
        return $this->listForUser($user, [
            'search' => '',
            'status' => '',
            'request_type' => '',
        ]);
    }
}
