<?php

namespace App\Http\Requests;

use App\Models\Department;
use App\Models\Position;
use App\Models\Section;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreEmployeeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $createAccount = filter_var($this->input('create_account'), FILTER_VALIDATE_BOOL);
        $emailSource = $this->input('account_email_source', 'employee');

        $this->merge([
            'create_account' => $createAccount,
            'account_email_source' => $emailSource,
            'account_email' => $createAccount && $emailSource === 'employee'
                ? $this->input('email')
                : $this->input('account_email'),
            'standard_timezone' => $this->input('standard_timezone', 'UTC'),
            'sick_leave_balance' => $this->filled('sick_leave_balance') ? $this->input('sick_leave_balance') : 0,
            'vacation_leave_balance' => $this->filled('vacation_leave_balance') ? $this->input('vacation_leave_balance') : 0,
        ]);
    }

    public function rules(): array
    {
        return [
            'employee_code' => ['required', 'string', 'max:50', 'unique:employees,employee_code'],
            'first_name' => ['required', 'string', 'max:100'],
            'middle_name' => ['nullable', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'email', 'max:255', 'unique:employees,email'],
            'phone' => ['nullable', 'string', 'max:30'],
            'department' => ['required', 'string', 'max:150', Rule::exists('departments', 'department_name')],
            'section' => [
                'nullable',
                'string',
                'max:150',
                function (string $attribute, mixed $value, \Closure $fail): void {
                    if ($value === null || $value === '') {
                        return;
                    }

                    $departmentId = Department::query()->where('department_name', $this->input('department'))->value('id');
                    $isValid = $departmentId !== null && Section::query()->where('department_id', $departmentId)->where('section_name', $value)->exists();

                    if (! $isValid) {
                        $fail('The selected section is invalid for the chosen department.');
                    }
                },
            ],
            'position' => [
                'required',
                'string',
                'max:150',
                function (string $attribute, mixed $value, \Closure $fail): void {
                    $sectionId = Section::query()
                        ->where('section_name', $this->input('section'))
                        ->whereHas('department', fn ($query) => $query->where('department_name', $this->input('department')))
                        ->value('id');

                    $isValid = $sectionId !== null && Position::query()->where('section_id', $sectionId)->where('position_name', $value)->exists();

                    if (! $isValid) {
                        $fail('The selected position is invalid for the chosen department and section.');
                    }
                },
            ],
            'employment_status' => ['required', 'in:active,inactive,probation,resigned,terminated'],
            'standard_timezone' => ['required', 'timezone:all'],
            'hire_date' => ['required', 'date'],
            'salary' => ['nullable', 'numeric', 'min:0'],
            'sick_leave_balance' => ['nullable', 'numeric', 'min:0'],
            'vacation_leave_balance' => ['nullable', 'numeric', 'min:0'],
            'address' => ['nullable', 'string', 'max:1000'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'create_account' => ['nullable', 'boolean'],
            'account_email_source' => ['nullable', Rule::requiredIf($this->boolean('create_account')), Rule::in(['employee', 'custom'])],
            'account_username' => ['nullable', 'string', 'min:3', 'max:255', Rule::requiredIf($this->boolean('create_account')), 'unique:users,username'],
            'account_email' => ['nullable', 'email', 'max:255', Rule::requiredIf($this->boolean('create_account')), 'unique:users,email'],
            'account_password' => ['nullable', 'string', 'min:8', 'max:255', Rule::requiredIf($this->boolean('create_account')), 'confirmed'],
            'account_password_confirmation' => ['nullable', 'string', 'min:8', 'max:255', Rule::requiredIf($this->boolean('create_account'))],
            'role_id' => ['nullable', Rule::requiredIf($this->boolean('create_account')), Rule::exists('roles', 'id')->where(fn ($query) => $query->where('guard_name', 'web'))],
        ];
    }
}
