<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class OvertimeRequestResource extends JsonResource
{
    public function toArray(Request $request): array
    {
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
        $filingTypeLabel = match ($this->filing_type) {
            'advance' => 'Advance filing',
            'delayed' => 'Delayed filing',
            default => ucfirst((string) $this->filing_type),
        };

        return [
            'id' => $this->id,
            'request_type' => 'overtime',
            'request_type_label' => 'OT Request',
            'employee_id' => $this->employee_id,
            'leave_type_id' => null,
            'employee' => $this->whenLoaded('employee', fn () => [
                'id' => $this->employee->id,
                'employee_code' => $this->employee->employee_code,
                'full_name' => $this->employee->full_name,
                'department' => $this->employee->department,
                'section' => $this->employee->section,
                'position' => $this->employee->position,
                'vacation_leave_balance' => null,
                'sick_leave_balance' => null,
            ]),
            'leave_type' => "OT Request ({$filingTypeLabel})",
            'leave_type_detail' => null,
            'start_date' => optional($this->overtime_date)->format('Y-m-d'),
            'end_date' => optional($this->overtime_date)->format('Y-m-d'),
            'number_of_days' => (float) $this->requested_hours,
            'reason' => $this->reason,
            'status' => $this->status,
            'current_approval_level' => $this->current_approval_level,
            'filing_type' => $this->filing_type,
            'filing_type_label' => $filingTypeLabel,
            'overtime_date' => optional($this->overtime_date)->format('Y-m-d'),
            'start_time' => $this->start_time,
            'end_time' => $this->end_time,
            'requested_hours' => (float) $this->requested_hours,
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
                'available_balance' => null,
                'required_balance' => null,
                'has_sufficient_balance' => true,
                'balance_message' => null,
            ],
            'actions' => [
                'can_edit' => $canEdit,
                'can_delete' => $canDelete,
                'can_decide' => $canDecide,
            ],
            'submitted_at' => optional($this->submitted_at)->toISOString(),
            'approved_at' => optional($this->approved_at)->toISOString(),
            'rejected_at' => optional($this->rejected_at)->toISOString(),
            'created_at' => optional($this->created_at)->toISOString(),
            'updated_at' => optional($this->updated_at)->toISOString(),
        ];
    }
}
