<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreScheduleAssignmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'employee_ids' => ['required', 'array', 'min:1'],
            'employee_ids.*' => ['required', 'integer', 'distinct', 'exists:employees,id'],
            'schedule_name' => ['required', 'string', 'max:120'],
            'time_in' => ['required', 'date_format:H:i'],
            'time_out' => ['required', 'date_format:H:i', 'different:time_in'],
            'start_date' => ['required', 'date'],
            'end_date' => ['required', 'date', 'after_or_equal:start_date'],
            'working_days' => ['required', 'array', 'min:1'],
            'working_days.*' => ['required', 'integer', Rule::in([1, 2, 3, 4, 5, 6, 7])],
            'notes' => ['nullable', 'string', 'max:2000'],
        ];
    }
}
