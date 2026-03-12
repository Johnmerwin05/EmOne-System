<?php

namespace App\Http\Requests;

use App\Models\Section;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateSectionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        /** @var Section $section */
        $section = $this->route('section');

        return [
            'department_id' => ['required', 'integer', 'exists:departments,id'],
            'section_code' => ['required', 'string', 'max:50', Rule::unique('sections', 'section_code')->ignore($section->id)],
            'section_name' => [
                'required',
                'string',
                'max:150',
                Rule::unique('sections', 'section_name')->ignore($section->id),
            ],
        ];
    }
}
