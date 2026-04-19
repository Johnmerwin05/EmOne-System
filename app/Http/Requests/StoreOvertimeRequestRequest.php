<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreOvertimeRequestRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'overtime_date' => ['required', 'date'],
            'start_time' => ['required', 'date_format:H:i'],
            'end_time' => [
                'required',
                'date_format:H:i',
                function (string $attribute, mixed $value, \Closure $fail) {
                    $startTime = (string) $this->input('start_time', '');

                    if ($startTime !== '' && $value <= $startTime) {
                        $fail('The end time must be later than the start time.');
                    }
                },
            ],
            'filing_type' => ['required', Rule::in(['advance', 'delayed'])],
            'reason' => ['required', 'string', 'max:2000'],
        ];
    }
}
