<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreHolidayRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'date' => ['required', 'date'],
            'name' => ['required', 'string', 'max:160'],
            'holiday_type' => ['required', Rule::in([
                'regular_holiday',
                'special_non_working_holiday',
                'special_working_holiday',
                'company_holiday',
                'company_event',
            ])],
            'description' => ['nullable', 'string', 'max:2000'],
        ];
    }
}
