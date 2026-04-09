<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
class AttendancePhotoCapture extends Model
{
    use HasFactory;

    protected $fillable = [
        'attendance_log_id',
        'user_id',
        'employee_id',
        'action_type',
        'timezone',
        'captured_at',
        'photo_path',
    ];

    protected function casts(): array
    {
        return [
            'captured_at' => 'datetime',
        ];
    }

    public function attendanceLog(): BelongsTo
    {
        return $this->belongsTo(AttendanceLog::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class);
    }

    public function getPhotoUrlAttribute(): string
    {
        return route('attendance.photos.show', $this, false);
    }
}
