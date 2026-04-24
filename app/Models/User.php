<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;
use Spatie\Permission\Traits\HasRoles;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, HasRoles, Notifiable;

    protected $fillable = [
        'name',
        'username',
        'email',
        'password',
        'employee_id',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
        ];
    }

    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class);
    }

    public function attendanceLogs(): HasMany
    {
        return $this->hasMany(AttendanceLog::class);
    }

    public function attendancePhotoCaptures(): HasMany
    {
        return $this->hasMany(AttendancePhotoCapture::class);
    }

    public function leaveRequestsForApproval(): HasMany
    {
        return $this->hasMany(LeaveRequest::class, 'current_approver_user_id');
    }

    public function hasAnyRoleName(array $roleNames): bool
    {
        return $this->hasAnyRole($roleNames);
    }

    public function isAdminLike(): bool
    {
        return $this->hasAnyRoleName(['Admin', 'System Admin']);
    }

    public function isManager(): bool
    {
        return $this->hasRole('Manager');
    }

    public function isSupervisor(): bool
    {
        return $this->hasRole('Supervisor');
    }

    public function isTimekeeper(): bool
    {
        return $this->hasRole('Timekeeper');
    }

    public function isPayrollOfficer(): bool
    {
        return $this->hasRole('Payroll Officer');
    }

    public function canManageWorkCalendar(): bool
    {
        return $this->hasAnyRoleName(['HR Officer', 'Admin', 'System Admin']);
    }

    public function canAssignWorkSchedules(): bool
    {
        return $this->hasAnyRoleName(['Supervisor', 'Manager', 'Admin', 'System Admin']);
    }

    public function canAccessScheduleManagement(): bool
    {
        return $this->canManageWorkCalendar() || $this->canAssignWorkSchedules();
    }

    public function canAccessAttendanceManagement(): bool
    {
        return $this->isTimekeeper() || $this->isAdminLike();
    }

    public function canAccessPayrollManagement(): bool
    {
        return $this->isAdminLike() || $this->isPayrollOfficer();
    }
}
