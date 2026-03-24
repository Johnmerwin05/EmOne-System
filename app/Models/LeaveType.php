<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class LeaveType extends Model
{
    use HasFactory;

    protected $fillable = [
        'leave_type_code',
        'leave_type_name',
        'description',
        'default_allocation',
        'allocation_type',
        'accrual_rate',
        'yearly_cap',
        'accrual_start_policy',
        'reset_cycle',
        'carry_over_policy',
    ];

    protected function casts(): array
    {
        return [
            'default_allocation' => 'decimal:2',
            'accrual_rate' => 'decimal:2',
            'yearly_cap' => 'decimal:2',
        ];
    }

    public function scopeSearch(Builder $query, ?string $term): Builder
    {
        $term = trim((string) $term);

        if ($term === '') {
            return $query;
        }

        return $query->where(function (Builder $builder) use ($term) {
            $builder
                ->where('leave_type_code', 'like', "%{$term}%")
                ->orWhere('leave_type_name', 'like', "%{$term}%")
                ->orWhere('description', 'like', "%{$term}%");
        });
    }

    public function leaveRequests(): HasMany
    {
        return $this->hasMany(LeaveRequest::class);
    }
}
