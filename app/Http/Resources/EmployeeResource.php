<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class EmployeeResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'employee_code' => $this->employee_code,
            'first_name' => $this->first_name,
            'middle_name' => $this->middle_name,
            'last_name' => $this->last_name,
            'full_name' => $this->full_name,
            'email' => $this->email,
            'phone' => $this->phone,
            'department' => $this->department,
            'section' => $this->section,
            'position' => $this->position,
            'employment_status' => $this->employment_status,
            'standard_timezone' => $this->standard_timezone,
            'hire_date' => optional($this->hire_date)->format('Y-m-d'),
            'salary' => $this->salary !== null ? (float) $this->salary : null,
            'sick_leave_balance' => $this->sick_leave_balance !== null ? (float) $this->sick_leave_balance : 0,
            'vacation_leave_balance' => $this->vacation_leave_balance !== null ? (float) $this->vacation_leave_balance : 0,
            'address' => $this->address,
            'notes' => $this->notes,
            'user' => $this->whenLoaded('user', fn () => $this->user ? [
                'id' => $this->user->id,
                'email' => $this->user->email,
                'role' => $this->user->roles->first()?->name,
            ] : null),
            'created_at' => optional($this->created_at)->toISOString(),
            'updated_at' => optional($this->updated_at)->toISOString(),
        ];
    }
}
