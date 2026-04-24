<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PayrollRunItemDeduction extends Model
{
    use HasFactory;

    protected $fillable = [
        'payroll_run_item_id',
        'payroll_deduction_config_id',
        'code',
        'name',
        'category',
        'employee_share',
        'employer_share',
        'computation_meta',
    ];

    protected function casts(): array
    {
        return [
            'employee_share' => 'decimal:2',
            'employer_share' => 'decimal:2',
            'computation_meta' => 'array',
        ];
    }

    public function payrollRunItem(): BelongsTo
    {
        return $this->belongsTo(PayrollRunItem::class);
    }

    public function config(): BelongsTo
    {
        return $this->belongsTo(PayrollDeductionConfig::class, 'payroll_deduction_config_id');
    }
}
