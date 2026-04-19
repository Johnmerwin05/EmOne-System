<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class GeneratedDtrReportRecipient extends Model
{
    use HasFactory;

    protected $fillable = [
        'generated_dtr_report_id',
        'employee_id',
        'user_id',
    ];

    public function report(): BelongsTo
    {
        return $this->belongsTo(GeneratedDtrReport::class, 'generated_dtr_report_id');
    }

    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
