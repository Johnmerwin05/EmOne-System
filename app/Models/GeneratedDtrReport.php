<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class GeneratedDtrReport extends Model
{
    use HasFactory;

    protected $fillable = [
        'generated_by_user_id',
        'scope_type',
        'division',
        'section',
        'batch_name',
        'start_date',
        'end_date',
        'employee_count',
        'filter_snapshot',
        'report_data',
        'generated_at',
    ];

    protected function casts(): array
    {
        return [
            'start_date' => 'date',
            'end_date' => 'date',
            'employee_count' => 'integer',
            'filter_snapshot' => 'array',
            'report_data' => 'array',
            'generated_at' => 'datetime',
        ];
    }

    public function generatedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'generated_by_user_id');
    }

    public function recipients(): HasMany
    {
        return $this->hasMany(GeneratedDtrReportRecipient::class);
    }
}
