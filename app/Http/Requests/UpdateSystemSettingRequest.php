<?php

namespace App\Http\Requests;

use App\Support\SystemTimezone;
use Illuminate\Foundation\Http\FormRequest;

class UpdateSystemSettingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'timezone' => trim((string) $this->input('timezone', 'UTC')),
            'company_name' => trim((string) $this->input('company_name', '')),
            'company_address' => trim((string) $this->input('company_address', '')),
            'company_email' => trim((string) $this->input('company_email', '')),
            'company_phone' => trim((string) $this->input('company_phone', '')),
            'holiday_pay_rules' => $this->input('holiday_pay_rules'),
        ]);
    }

    public function rules(): array
    {
        return [
            'timezone' => [
                'required',
                'string',
                'max:64',
                function (string $attribute, mixed $value, \Closure $fail): void {
                    if (! SystemTimezone::isValid((string) $value)) {
                        $fail('Please select a valid timezone.');
                    }
                },
            ],
            'company_name' => ['required', 'string', 'max:255'],
            'company_address' => ['required', 'string', 'max:500'],
            'company_email' => ['required', 'email', 'max:255'],
            'company_phone' => ['required', 'string', 'max:50'],
            'holiday_pay_rules' => ['nullable', 'array'],
            'holiday_pay_rules.meta' => ['nullable', 'array'],
            'holiday_pay_rules.meta.version' => ['nullable', 'string', 'max:50'],
            'holiday_pay_rules.meta.currency' => ['nullable', 'string', 'max:10'],
            'holiday_pay_rules.meta.basic_hours_per_day' => ['nullable', 'numeric', 'min:1', 'max:24'],
            'holiday_pay_rules.meta.daily_rate_divisor' => ['nullable', 'numeric', 'min:1', 'max:31'],
            'holiday_pay_rules.rules' => ['nullable', 'array'],
            'holiday_pay_rules.rules.*.code' => ['nullable', 'string', 'max:20'],
            'holiday_pay_rules.rules.*.description' => ['nullable', 'string', 'max:255'],
            'holiday_pay_rules.rules.*.worked_multiplier' => ['nullable', 'numeric', 'min:0', 'max:10'],
            'holiday_pay_rules.rules.*.unworked_multiplier' => ['nullable', 'numeric', 'min:0', 'max:10'],
            'holiday_pay_rules.rules.*.overtime_multiplier' => ['nullable', 'numeric', 'min:0', 'max:10'],
            'holiday_pay_rules.rules.*.rest_day_worked_multiplier' => ['nullable', 'numeric', 'min:0', 'max:10'],
            'holiday_pay_rules.rules.*.rest_day_overtime_multiplier' => ['nullable', 'numeric', 'min:0', 'max:10'],
            'holiday_pay_rules.rules.*.no_work_no_pay' => ['nullable', 'boolean'],
            'holiday_pay_rules.rules.*.schedule_required' => ['nullable', 'boolean'],
            'holiday_pay_rules.rules.*.counts_as_paid_day_without_logs' => ['nullable', 'boolean'],
            'holiday_pay_rules.rules.*.active' => ['nullable', 'boolean'],
        ];
    }
}
