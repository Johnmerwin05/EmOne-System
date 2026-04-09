<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class AttendanceLog extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'employee_id',
        'timezone',
        'attendance_date',
        'clock_in_at',
        'clock_out_at',
        'worked_minutes',
    ];

    protected function casts(): array
    {
        return [
            'attendance_date' => 'date',
            'clock_in_at' => 'datetime',
            'clock_out_at' => 'datetime',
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

    public function photoCaptures(): HasMany
    {
        return $this->hasMany(AttendancePhotoCapture::class);
    }

    public function getClockInLocalAttribute(): ?CarbonImmutable
    {
        if (! $this->clock_in_at) {
            return null;
        }

        return CarbonImmutable::parse($this->clock_in_at, 'UTC')->setTimezone($this->timezone);
    }

    public function getClockOutLocalAttribute(): ?CarbonImmutable
    {
        if (! $this->clock_out_at) {
            return null;
        }

        return CarbonImmutable::parse($this->clock_out_at, 'UTC')->setTimezone($this->timezone);
    }
}
