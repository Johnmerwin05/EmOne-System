<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class LeaveTypeResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'leave_type_code' => $this->leave_type_code,
            'leave_type_name' => $this->leave_type_name,
            'description' => $this->description,
            'default_allocation' => $this->default_allocation !== null ? (float) $this->default_allocation : null,
            'allocation_type' => $this->allocation_type,
            'accrual_rate' => $this->accrual_rate !== null ? (float) $this->accrual_rate : null,
            'yearly_cap' => $this->yearly_cap !== null ? (float) $this->yearly_cap : null,
            'accrual_start_policy' => $this->accrual_start_policy,
            'reset_cycle' => $this->reset_cycle,
            'carry_over_policy' => $this->carry_over_policy,
            'created_at' => optional($this->created_at)->toISOString(),
            'updated_at' => optional($this->updated_at)->toISOString(),
        ];
    }
}
