<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PositionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'position_code' => $this->position_code,
            'position_name' => $this->position_name,
            'department_id' => $this->department_id,
            'section_id' => $this->section_id,
            'department' => $this->department ? [
                'id' => $this->department->id,
                'department_code' => $this->department->department_code,
                'department_name' => $this->department->department_name,
            ] : null,
            'section' => $this->section ? [
                'id' => $this->section->id,
                'section_code' => $this->section->section_code,
                'section_name' => $this->section->section_name,
            ] : null,
            'employees_count' => $this->whenCounted('employees'),
            'created_at' => optional($this->created_at)->toISOString(),
            'updated_at' => optional($this->updated_at)->toISOString(),
        ];
    }
}
