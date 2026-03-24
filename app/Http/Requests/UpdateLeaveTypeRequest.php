<?php

namespace App\Http\Requests;

use App\Models\LeaveType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateLeaveTypeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $leaveType = $this->route('leaveType');
        $leaveTypeModel = $leaveType instanceof LeaveType ? $leaveType : LeaveType::query()->findOrFail((int) $leaveType);

        return [
            'leave_type_code' => ['required', 'string', 'max:50', Rule::unique('leave_types', 'leave_type_code')->ignore($leaveTypeModel->id)],
            'leave_type_name' => ['required', 'string', 'max:120', Rule::unique('leave_types', 'leave_type_name')->ignore($leaveTypeModel->id)],
            'description' => ['nullable', 'string', 'max:2000'],
            'default_allocation' => ['nullable', 'numeric', 'min:0'],
            'allocation_type' => ['required', Rule::in(['monthly', 'yearly', 'custom'])],
            'accrual_rate' => ['nullable', 'numeric', 'min:0'],
            'yearly_cap' => ['nullable', 'numeric', 'min:0'],
            'accrual_start_policy' => ['required', Rule::in(['immediate', 'after_1_year'])],
            'reset_cycle' => ['required', Rule::in(['yearly', 'none'])],
            'carry_over_policy' => ['nullable', Rule::in(['none', 'full'])],
        ];
    }
}
