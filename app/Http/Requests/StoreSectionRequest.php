<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreSectionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'department_id' => ['required', 'integer', 'exists:departments,id'],
            'section_code' => ['required', 'string', 'max:50', 'unique:sections,section_code'],
            'section_name' => [
                'required',
                'string',
                'max:150',
                'unique:sections,section_name',
            ],
        ];
    }
}
