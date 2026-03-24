<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateLeaveRequestRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if ($this->filled('leave_type_id')) {
            $this->merge([
                'leave_type_id' => (int) $this->input('leave_type_id'),
            ]);
        }
    }

    public function rules(): array
    {
        return [
            'leave_type_id' => ['required', Rule::exists('leave_types', 'id')],
            'start_date' => ['required', 'date'],
            'end_date' => ['required', 'date', 'after_or_equal:start_date'],
            'number_of_days' => ['required', 'numeric', 'min:0.5'],
            'reason' => ['required', 'string', 'max:2000'],
        ];
    }
}
