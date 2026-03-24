<?php

namespace Database\Seeders;

use App\Models\LeaveType;
use Illuminate\Database\Seeder;

class LeaveTypeSeeder extends Seeder
{
    public function run(): void
    {
        $types = [
            ['leave_type_code' => 'VL', 'leave_type_name' => 'Vacation Leave', 'description' => 'Planned personal leave.', 'default_allocation' => 15, 'allocation_type' => 'monthly', 'accrual_rate' => 1.25, 'yearly_cap' => 15, 'accrual_start_policy' => 'immediate', 'reset_cycle' => 'yearly', 'carry_over_policy' => 'none'],
            ['leave_type_code' => 'SL', 'leave_type_name' => 'Sick Leave', 'description' => 'Leave used for illness or recovery.', 'default_allocation' => 5, 'allocation_type' => 'yearly', 'accrual_rate' => null, 'yearly_cap' => 5, 'accrual_start_policy' => 'immediate', 'reset_cycle' => 'yearly', 'carry_over_policy' => 'none'],
            ['leave_type_code' => 'EL', 'leave_type_name' => 'Emergency Leave', 'description' => 'Urgent leave for unforeseen situations.', 'default_allocation' => null, 'allocation_type' => 'custom', 'accrual_rate' => null, 'yearly_cap' => null, 'accrual_start_policy' => 'immediate', 'reset_cycle' => 'none', 'carry_over_policy' => 'none'],
            ['leave_type_code' => 'ML', 'leave_type_name' => 'Maternity Leave', 'description' => 'Leave granted for maternity-related absences.', 'default_allocation' => null, 'allocation_type' => 'custom', 'accrual_rate' => null, 'yearly_cap' => null, 'accrual_start_policy' => 'immediate', 'reset_cycle' => 'none', 'carry_over_policy' => 'none'],
        ];

        foreach ($types as $type) {
            LeaveType::query()->updateOrCreate(
                ['leave_type_code' => $type['leave_type_code']],
                $type,
            );
        }
    }
}
