<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StorePositionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'position_code' => ['required', 'string', 'max:50', 'unique:positions,position_code'],
            'position_name' => [
                'required',
                'string',
                'max:150',
                Rule::unique('positions', 'position_name')->where(fn ($query) => $query
                    ->where('department_id', $this->integer('department_id'))
                    ->where('section_id', $this->integer('section_id'))),
            ],
            'department_id' => ['required', 'integer', 'exists:departments,id'],
            'section_id' => [
                'required',
                'integer',
                'exists:sections,id',
                Rule::exists('sections', 'id')->where(fn ($query) => $query->where('department_id', $this->integer('department_id'))),
            ],
        ];
    }
}
