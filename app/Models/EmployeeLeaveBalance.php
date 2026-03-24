<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class EmployeeLeaveBalance extends Model
{
    use HasFactory;

    protected $fillable = [
        'employee_id',
        'leave_type_id',
        'balance',
        'accrued_balance',
        'used_balance',
        'last_accrual_date',
    ];

    protected function casts(): array
    {
        return [
            'balance' => 'decimal:2',
            'accrued_balance' => 'decimal:2',
            'used_balance' => 'decimal:2',
            'last_accrual_date' => 'date',
        ];
    }

    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class);
    }

    public function leaveType(): BelongsTo
    {
        return $this->belongsTo(LeaveType::class);
    }
}
