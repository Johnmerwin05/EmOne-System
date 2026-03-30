<?php

namespace App\Http\Resources;

use App\Support\LeaveBalanceService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class LeaveRequestResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $employeeBalanceSummary = $this->relationLoaded('employee') && $this->employee
            ? ($this->employee->getAttribute('computed_leave_balances') ?: app(LeaveBalanceService::class)->summaryForEmployee($this->employee))
            : ['vacation_leave_balance' => 0, 'sick_leave_balance' => 0];
        $user = $request->user();
        $userEmployee = $user?->employee;
        $isAdminLike = $user?->hasAnyRole(['Admin', 'System Admin']) ?? false;
        $canEdit = $this->status !== 'Approved'
            && (
                $isAdminLike
                || ($userEmployee && (int) $userEmployee->id === (int) $this->employee_id)
            );
        $canDelete = $canEdit;
        $canDecide = $this->status === 'Pending' && $user && (int) $this->current_approver_user_id === (int) $user->id;
        $availableBalance = null;
        $requiredBalance = null;
        $hasSufficientBalance = null;
        $balanceMessage = null;

        if ($this->relationLoaded('employee') && $this->employee && $this->relationLoaded('leaveType') && $this->leaveType) {
            $balanceService = app(LeaveBalanceService::class);
            $summaryItems = $employeeBalanceSummary['items'] ?? [];
            $summaryMatch = collect($summaryItems)->first(
                fn (array $item) => (int) $item['leave_type_id'] === (int) $this->leaveType->id
            );
            $availableBalance = $summaryMatch['available'] ?? $balanceService->availableBalance($this->employee, $this->leaveType);
            $requiredBalance = $balanceService->deductionAmount($this->leaveType, (float) $this->number_of_days);
            $hasSufficientBalance = $availableBalance === INF || $availableBalance >= $requiredBalance;
            $balanceMessage = $hasSufficientBalance
                ? 'Sufficient leave balance available for approval.'
                : 'The employee does not have enough leave balance for approval.';
        }

        return [
            'id' => $this->id,
            'request_type' => 'leave',
            'request_type_label' => 'Leave Request',
            'employee_id' => $this->employee_id,
            'leave_type_id' => $this->leave_type_id,
            'employee' => $this->whenLoaded('employee', fn () => [
                'id' => $this->employee->id,
                'employee_code' => $this->employee->employee_code,
                'full_name' => $this->employee->full_name,
                'department' => $this->employee->department,
                'section' => $this->employee->section,
                'position' => $this->employee->position,
                'vacation_leave_balance' => $employeeBalanceSummary['vacation_leave_balance'],
                'sick_leave_balance' => $employeeBalanceSummary['sick_leave_balance'],
            ]),
            'leave_type' => $this->leave_type,
            'leave_type_detail' => $this->whenLoaded('leaveType', fn () => $this->leaveType ? [
                'id' => $this->leaveType->id,
                'leave_type_code' => $this->leaveType->leave_type_code,
                'leave_type_name' => $this->leaveType->leave_type_name,
                'default_allocation' => $this->leaveType->default_allocation !== null ? (float) $this->leaveType->default_allocation : null,
            ] : null),
            'start_date' => optional($this->start_date)->format('Y-m-d'),
            'end_date' => optional($this->end_date)->format('Y-m-d'),
            'number_of_days' => (float) $this->number_of_days,
            'reason' => $this->reason,
            'status' => $this->status,
            'current_approval_level' => $this->current_approval_level,
            'approver_information' => [
                'current_approver' => $this->whenLoaded('currentApprover', fn () => $this->currentApprover ? [
                    'id' => $this->currentApprover->id,
                    'name' => $this->currentApprover->name,
                    'role' => $this->currentApprover->roles->first()?->name,
                    'department' => $this->currentApprover->employee?->department,
                    'section' => $this->currentApprover->employee?->section,
                ] : null),
                'final_approver' => $this->whenLoaded('finalApprover', fn () => $this->finalApprover ? [
                    'id' => $this->finalApprover->id,
                    'name' => $this->finalApprover->name,
                    'role' => $this->finalApprover->roles->first()?->name,
                    'department' => $this->finalApprover->employee?->department,
                    'section' => $this->finalApprover->employee?->section,
                ] : null),
                'steps' => $this->whenLoaded('approvals', fn () => $this->approvals->map(fn ($approval) => [
                    'id' => $approval->id,
                    'approval_level' => $approval->approval_level,
                    'status' => $approval->status,
                    'remarks' => $approval->remarks,
                    'acted_at' => optional($approval->acted_at)->toISOString(),
                    'approver' => [
                        'id' => $approval->approver->id,
                        'name' => $approval->approver->name,
                        'role' => $approval->approver->roles->first()?->name,
                        'department' => $approval->approver->employee?->department,
                        'section' => $approval->approver->employee?->section,
                    ],
                ])->values()),
            ],
            'approval_checks' => [
                'available_balance' => $availableBalance !== null && $availableBalance !== INF ? round((float) $availableBalance, 2) : null,
                'required_balance' => $requiredBalance !== null ? round((float) $requiredBalance, 2) : null,
                'has_sufficient_balance' => $hasSufficientBalance,
                'balance_message' => $balanceMessage,
            ],
            'submitted_at' => optional($this->submitted_at)->toISOString(),
            'approved_at' => optional($this->approved_at)->toISOString(),
            'rejected_at' => optional($this->rejected_at)->toISOString(),
            'actions' => [
                'can_edit' => $canEdit,
                'can_delete' => $canDelete,
                'can_decide' => $canDecide,
            ],
            'created_at' => optional($this->created_at)->toISOString(),
            'updated_at' => optional($this->updated_at)->toISOString(),
        ];
    }
}
