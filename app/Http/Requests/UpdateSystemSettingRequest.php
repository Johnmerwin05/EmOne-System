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
        ];
    }
}
