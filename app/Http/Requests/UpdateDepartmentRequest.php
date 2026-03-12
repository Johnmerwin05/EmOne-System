<?php

namespace App\Http\Requests;

use App\Models\Department;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateDepartmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        /** @var Department $department */
        $department = $this->route('department');

        return [
            'department_code' => ['required', 'string', 'max:50', Rule::unique('departments', 'department_code')->ignore($department->id)],
            'department_name' => ['required', 'string', 'max:150', Rule::unique('departments', 'department_name')->ignore($department->id)],
        ];
    }
}
