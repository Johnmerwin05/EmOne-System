<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AttendanceLog extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'employee_id',
        'timezone',
        'attendance_date',
        'clock_in_at_utc',
        'clock_out_at_utc',
        'worked_minutes',
    ];

    protected function casts(): array
    {
        return [
            'attendance_date' => 'date',
            'clock_in_at_utc' => 'datetime',
            'clock_out_at_utc' => 'datetime',
            'worked_minutes' => 'integer',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class);
    }

    public function getClockInLocalAttribute(): ?CarbonImmutable
    {
        if (! $this->clock_in_at_utc) {
            return null;
        }

        return CarbonImmutable::parse($this->clock_in_at_utc, 'UTC')->setTimezone($this->timezone);
    }

    public function getClockOutLocalAttribute(): ?CarbonImmutable
    {
        if (! $this->clock_out_at_utc) {
            return null;
        }

        return CarbonImmutable::parse($this->clock_out_at_utc, 'UTC')->setTimezone($this->timezone);
    }
}
