<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class PayrollRun extends Model
{
    use HasFactory;

    protected $fillable = [
        'generated_dtr_report_id',
        'processed_by_user_id',
        'run_number',
        'batch_name',
        'status',
        'period_start',
        'period_end',
        'cutoff_key',
        'employee_count',
        'gross_pay_total',
        'deductions_total',
        'net_pay_total',
        'config_snapshot',
        'summary',
        'processed_at',
    ];

    protected function casts(): array
    {
        return [
            'period_start' => 'date',
            'period_end' => 'date',
            'employee_count' => 'integer',
            'gross_pay_total' => 'decimal:2',
            'deductions_total' => 'decimal:2',
            'net_pay_total' => 'decimal:2',
            'config_snapshot' => 'array',
            'summary' => 'array',
            'processed_at' => 'datetime',
        ];
    }

    public function dtrReport(): BelongsTo
    {
        return $this->belongsTo(GeneratedDtrReport::class, 'generated_dtr_report_id');
    }

    public function processedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'processed_by_user_id');
    }

    public function items(): HasMany
    {
        return $this->hasMany(PayrollRunItem::class);
    }

    public function payslips(): HasMany
    {
        return $this->hasMany(Payslip::class);
    }
}
