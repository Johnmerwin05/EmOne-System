<?php

namespace App\Http\Requests;

use App\Models\Position;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdatePositionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        /** @var Position $position */
        $position = $this->route('position');

        return [
            'position_code' => ['required', 'string', 'max:50', Rule::unique('positions', 'position_code')->ignore($position->id)],
            'position_name' => [
                'required',
                'string',
                'max:150',
                Rule::unique('positions', 'position_name')
                    ->where(fn ($query) => $query
                        ->where('department_id', $this->integer('department_id'))
                        ->where('section_id', $this->integer('section_id')))
                    ->ignore($position->id),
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
