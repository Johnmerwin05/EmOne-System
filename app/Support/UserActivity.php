<?php

namespace App\Support;

use App\Models\AttendanceLog;
use App\Models\AttendancePhotoCapture;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\Cache;

class UserActivity
{
    public static function resolveTimezone(?User $user): string
    {
        return SystemTimezone::current() ?: ($user?->employee?->standard_timezone ?: 'UTC');
    }

    public static function activeLog(User $user): ?AttendanceLog
    {
        return AttendanceLog::query()
            ->where('user_id', $user->id)
            ->whereNull('clock_out_at')
            ->latest('clock_in_at')
            ->first();
    }

    public static function todayLog(User $user, string $timezone): ?AttendanceLog
    {
        $attendanceDay = AttendanceDay::forTimezone($timezone);

        return AttendanceLog::query()
            ->where('user_id', $user->id)
            ->where(function (Builder $query) use ($attendanceDay) {
                $query
                    ->whereDate('attendance_date', $attendanceDay->date())
                    ->orWhereBetween('clock_in_at', [
                        $attendanceDay->startUtc()->toDateTimeString(),
                        $attendanceDay->endUtc()->toDateTimeString(),
                    ]);
            })
            ->latest('clock_in_at')
            ->first();
    }

    public static function dashboardPayload(User $user): array
    {
        return Cache::remember(
            self::dashboardCacheKey($user),
            now()->addSeconds(15),
            function () use ($user) {
                $user->loadMissing([
                    'employee:id,employee_code,first_name,middle_name,last_name,department,section,position,employment_status,hire_date,standard_timezone',
                    'roles:id,name',
                ]);
                $leaveBalances = $user->employee
                    ? app(LeaveBalanceService::class)->summaryForEmployee($user->employee)
                    : ['vacation_leave_balance' => 0.0, 'sick_leave_balance' => 0.0];

                $timezone = self::resolveTimezone($user);
                $attendanceDay = AttendanceDay::forTimezone($timezone);
                $nowLocal = $attendanceDay->localNow;
                $today = $attendanceDay->date();
                $weekStartUtc = $nowLocal->startOfWeek()->setTimezone('UTC');
                $monthStartUtc = $nowLocal->startOfMonth()->setTimezone('UTC');

                $recentLogs = AttendanceLog::query()
                    ->where('user_id', $user->id)
                    ->with([
                        'photoCaptures' => fn ($query) => $query
                            ->select([
                                'id',
                                'attendance_log_id',
                                'action_type',
                                'photo_path',
                            ])
                            ->latest('captured_at'),
                    ])
                    ->select([
                        'id',
                        'attendance_date',
                        'timezone',
                        'clock_in_at',
                        'clock_out_at',
                        'worked_minutes',
                    ])
                    ->latest('clock_in_at')
                    ->limit(10)
                    ->get();

                $activeLog = self::activeLog($user);
                $todayLog = self::todayLog($user, $timezone);
                $hasCompletedAttendanceToday = (bool) ($todayLog && $todayLog->clock_in_at && $todayLog->clock_out_at);

                $weekMinutes = (int) AttendanceLog::query()
                    ->where('user_id', $user->id)
                    ->whereNotNull('clock_out_at')
                    ->where('clock_in_at', '>=', $weekStartUtc->toDateTimeString())
                    ->sum('worked_minutes');

                $monthAttendanceDays = (int) AttendanceLog::query()
                    ->where('user_id', $user->id)
                    ->where('clock_in_at', '>=', $monthStartUtc->toDateTimeString())
                    ->count();

                $canClockOut = (bool) $activeLog;
                $canClockIn = ! $canClockOut && ! $hasCompletedAttendanceToday;

                return [
                    'user' => [
                        'id' => $user->id,
                        'name' => $user->name,
                        'username' => $user->username,
                        'email' => $user->email,
                        'roles' => $user->getRoleNames()->values(),
                    ],
                    'employee' => $user->employee ? [
                        'employee_code' => $user->employee->employee_code,
                        'full_name' => $user->employee->full_name,
                        'department' => $user->employee->department,
                        'section' => $user->employee->section,
                        'position' => $user->employee->position,
                        'employment_status' => $user->employee->employment_status,
                        'hire_date' => optional($user->employee->hire_date)->format('Y-m-d'),
                        'standard_timezone' => $user->employee->standard_timezone,
                        'sick_leave_balance' => $leaveBalances['sick_leave_balance'],
                        'vacation_leave_balance' => $leaveBalances['vacation_leave_balance'],
                    ] : null,
                    'clock' => [
                        'timezone' => $timezone,
                        'server_time' => $nowLocal->toIso8601String(),
                        'attendance_date' => $today,
                        'is_clocked_in' => (bool) $activeLog,
                        'has_completed_attendance_today' => $hasCompletedAttendanceToday,
                        'can_clock_in' => $canClockIn,
                        'can_clock_out' => $canClockOut,
                        'active_log_id' => $activeLog?->id,
                        'status_label' => $activeLog ? 'Clocked in' : ($hasCompletedAttendanceToday ? 'Completed today' : 'Clocked out'),
                        'status_message' => $activeLog
                            ? 'You are currently clocked in.'
                            : ($hasCompletedAttendanceToday ? 'You have already completed your attendance for today.' : 'You are currently clocked out.'),
                        'last_clock_in' => optional($activeLog?->clock_in_local)->toIso8601String()
                            ?? optional($recentLogs->first()?->clock_in_local)->toIso8601String(),
                        'last_clock_out' => optional($recentLogs->first(fn (AttendanceLog $log) => $log->clock_out_at !== null)?->clock_out_local)->toIso8601String(),
                    ],
                    'metrics' => [
                        'week_worked_minutes' => $weekMinutes,
                        'month_attendance_days' => $monthAttendanceDays,
                        'recent_activity_count' => $recentLogs->count(),
                    ],
                    'attendance_logs' => $recentLogs->map(function (AttendanceLog $log) {
                        $clockInCapture = $log->photoCaptures->first(
                            fn (AttendancePhotoCapture $capture) => $capture->action_type === 'clock-in'
                        );
                        $clockOutCapture = $log->photoCaptures->first(
                            fn (AttendancePhotoCapture $capture) => $capture->action_type === 'clock-out'
                        );

                        return [
                            'id' => $log->id,
                            'attendance_date' => optional($log->attendance_date)->format('Y-m-d'),
                            'timezone' => $log->timezone,
                            'clock_in_at' => optional($log->clock_in_local)->toIso8601String(),
                            'clock_in_photo_url' => $clockInCapture?->photo_url,
                            'clock_out_at' => optional($log->clock_out_local)->toIso8601String(),
                            'clock_out_photo_url' => $clockOutCapture?->photo_url,
                            'worked_minutes' => $log->worked_minutes,
                            'status' => $log->clock_out_at ? 'completed' : 'active',
                        ];
                    })->values(),
                ];
            },
        );
    }

    public static function forgetCachedDashboard(User $user): void
    {
        Cache::forget(self::dashboardCacheKey($user));
    }

    public static function dashboardCacheKey(User $user): string
    {
        return sprintf('user_activity:dashboard:%d', $user->id);
    }
}
