<?php

namespace App\Support;

use App\Models\OvertimeRequest;

class OvertimeRequestWorkflow
{
    public function __construct(protected LeaveRequestWorkflow $leaveRequestWorkflow) {}

    public function initialize(OvertimeRequest $overtimeRequest): OvertimeRequest
    {
        $overtimeRequest->loadMissing('employee');
        $approvers = $this->leaveRequestWorkflow->resolveApprovers($overtimeRequest->employee);

        foreach ($approvers as $index => $approver) {
            $overtimeRequest->approvals()->create([
                'approver_user_id' => $approver['user']->id,
                'approval_level' => $approver['level'],
                'status' => $index === 0 ? 'Pending' : 'Queued',
            ]);
        }

        $overtimeRequest->forceFill([
            'status' => 'Pending',
            'current_approver_user_id' => $approvers[0]['user']->id,
            'current_approval_level' => $approvers[0]['level'],
            'submitted_at' => now(),
            'approved_at' => null,
            'rejected_at' => null,
            'final_approver_user_id' => null,
            'final_approver_notes' => null,
        ])->save();

        return $overtimeRequest->refresh()->load([
            'employee.user.roles',
            'approvals.approver.employee',
            'approvals.approver.roles',
            'currentApprover.employee',
            'currentApprover.roles',
            'finalApprover.employee',
            'finalApprover.roles',
        ]);
    }
}
