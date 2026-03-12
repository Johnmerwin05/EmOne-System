<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreDepartmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'department_code' => ['required', 'string', 'max:50', 'unique:departments,department_code'],
            'department_name' => ['required', 'string', 'max:150', 'unique:departments,department_name'],
        ];
    }
}
