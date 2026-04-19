<?php

namespace App\Http\Controllers;

use App\Models\AttendanceLog;
use App\Services\AttendanceManagementService;
use App\Services\AttendancePhotoService;
use App\Support\AttendanceDay;
use App\Support\RealtimePublisher;
use App\Support\UserActivity;
use App\Services\ScheduleAssignmentService;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\HttpException;

class ClockController extends Controller
{
    public function __construct(
        protected RealtimePublisher $realtimePublisher,
        protected ScheduleAssignmentService $scheduleAssignmentService,
        protected AttendancePhotoService $attendancePhotoService,
        protected AttendanceManagementService $attendanceManagementService,
    ) {}

    public function status(Request $request): JsonResponse
    {
        return response()->json([
            'message' => 'Clock status fetched successfully.',
            'data' => UserActivity::dashboardPayload($request->user())['clock'],
        ]);
    }

    public function clockIn(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'photo' => ['required', 'image', 'max:6144'],
        ]);

        $user = $request->user()->loadMissing('employee');
        $timezone = UserActivity::resolveTimezone($user);
        $attendanceDay = AttendanceDay::forTimezone($timezone);
        $attendanceDate = $attendanceDay->date();

        $this->scheduleAssignmentService->assertUserHasValidScheduleForDate(
            $user,
            CarbonImmutable::parse($attendanceDate),
        );

        DB::transaction(function () use ($user, $timezone, $attendanceDate, $attendanceDay, $validated) {
            $activeLog = AttendanceLog::query()
                ->where('user_id', $user->id)
                ->whereNull('clock_out_at')
                ->lockForUpdate()
                ->latest('clock_in_at')
                ->first();

            if ($activeLog !== null) {
                if (! $attendanceDay->includesLog($activeLog)) {
                    throw new HttpException(422, 'An unfinished attendance record from a previous business day is still open.');
                }

                throw new HttpException(422, 'You are already clocked in.');
            }

            $todayLog = AttendanceLog::query()
                ->where('user_id', $user->id)
                ->where(function (Builder $query) use ($attendanceDay, $attendanceDate) {
                    $query
                        ->whereDate('attendance_date', $attendanceDate)
                        ->orWhereBetween('clock_in_at', [
                            $attendanceDay->startUtc()->toDateTimeString(),
                            $attendanceDay->endUtc()->toDateTimeString(),
                        ]);
                })
                ->lockForUpdate()
                ->latest('clock_in_at')
                ->first();

            if ($todayLog !== null && $todayLog->clock_out_at !== null) {
                throw new HttpException(422, 'You have already completed attendance for today.');
            }

            if ($todayLog !== null && $todayLog->clock_in_at !== null) {
                throw new HttpException(422, 'You are already clocked in.');
            }

            $nowUtc = CarbonImmutable::now('UTC');

            $attendanceLog = AttendanceLog::query()->create([
                'user_id' => $user->id,
                'employee_id' => $user->employee?->id,
                'timezone' => $timezone,
                'attendance_date' => $attendanceDate,
                'clock_in_at' => $nowUtc->toDateTimeString(),
            ]);

            $this->attendancePhotoService->storeCapture(
                $validated['photo'],
                $user,
                $attendanceLog,
                'clock-in',
                $nowUtc,
                $timezone,
            );
        });

        $user = $user->fresh(['employee', 'roles']);
        UserActivity::forgetCachedDashboard($user);
        $this->attendanceManagementService->bumpAttendanceLogsVersion();
        $payload = UserActivity::dashboardPayload($user);
        $this->realtimePublisher->broadcastDashboard($user);

        return response()->json([
            'message' => 'Clocked in successfully.',
            'data' => $payload['clock'],
        ]);
    }

    public function clockOut(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'photo' => ['required', 'image', 'max:6144'],
        ]);

        $user = $request->user()->loadMissing('employee');
        $timezone = UserActivity::resolveTimezone($user);
        $attendanceDay = AttendanceDay::forTimezone($timezone);
        $warning = null;

        $this->scheduleAssignmentService->assertUserHasValidScheduleForDate(
            $user,
            CarbonImmutable::parse($attendanceDay->date()),
        );

        DB::transaction(function () use ($user, $attendanceDay, $timezone, $validated, & $warning) {
            $activeLog = AttendanceLog::query()
                ->where('user_id', $user->id)
                ->whereNull('clock_out_at')
                ->lockForUpdate()
                ->latest('clock_in_at')
                ->first();

            if ($activeLog === null) {
                throw new HttpException(422, 'You cannot clock out before clocking in.');
            }

            if (! $attendanceDay->includesLog($activeLog)) {
                $warning = 'You do not have a clock-out record for yesterday.';
            }

            $clockInUtc = CarbonImmutable::parse($activeLog->clock_in_at, 'UTC');
            $nowUtc = CarbonImmutable::now('UTC');

            if ($nowUtc->lessThanOrEqualTo($clockInUtc)) {
                throw new HttpException(422, 'Clock-out time is invalid.');
            }

            $activeLog->update([
                'clock_out_at' => $nowUtc->toDateTimeString(),
                'worked_minutes' => $clockInUtc->diffInMinutes($nowUtc),
            ]);

            $this->attendancePhotoService->storeCapture(
                $validated['photo'],
                $user,
                $activeLog->fresh(),
                'clock-out',
                $nowUtc,
                $timezone,
            );
        });

        $user = $user->fresh(['employee', 'roles']);
        UserActivity::forgetCachedDashboard($user);
        $this->attendanceManagementService->bumpAttendanceLogsVersion();
        $payload = UserActivity::dashboardPayload($user);
        $this->realtimePublisher->broadcastDashboard($user);

        return response()->json([
            'message' => 'Clocked out successfully.',
            'warning' => $warning,
            'data' => $payload['clock'],
        ]);
    }
}
