<?php

namespace App\Http\Controllers;

use App\Models\AttendanceLog;
use App\Support\RealtimePublisher;
use App\Support\UserActivity;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\HttpException;

class ClockController extends Controller
{
    public function __construct(protected RealtimePublisher $realtimePublisher) {}

    public function status(Request $request): JsonResponse
    {
        return response()->json([
            'message' => 'Clock status fetched successfully.',
            'data' => UserActivity::dashboardPayload($request->user())['clock'],
        ]);
    }

    public function clockIn(Request $request): JsonResponse
    {
        $user = $request->user()->loadMissing('employee');
        $timezone = UserActivity::resolveTimezone($user);
        $attendanceDate = CarbonImmutable::now($timezone)->toDateString();

        DB::transaction(function () use ($user, $timezone, $attendanceDate) {
            $activeLog = AttendanceLog::query()
                ->where('user_id', $user->id)
                ->whereNull('clock_out_at')
                ->lockForUpdate()
                ->latest('clock_in_at')
                ->first();

            if ($activeLog !== null) {
                throw new HttpException(422, 'You are already clocked in.');
            }

            $todayLog = AttendanceLog::query()
                ->where('user_id', $user->id)
                ->where('attendance_date', $attendanceDate)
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

            AttendanceLog::query()->create([
                'user_id' => $user->id,
                'employee_id' => $user->employee?->id,
                'timezone' => $timezone,
                'attendance_date' => $attendanceDate,
                'clock_in_at' => $nowUtc->toDateTimeString(),
            ]);
        });

        $user = $user->fresh(['employee', 'roles']);
        UserActivity::forgetCachedDashboard($user);
        $payload = UserActivity::dashboardPayload($user);
        $this->realtimePublisher->broadcastDashboard($user);

        return response()->json([
            'message' => 'Clocked in successfully.',
            'data' => $payload['clock'],
        ]);
    }

    public function clockOut(Request $request): JsonResponse
    {
        $user = $request->user()->loadMissing('employee');

        DB::transaction(function () use ($user) {
            $activeLog = AttendanceLog::query()
                ->where('user_id', $user->id)
                ->whereNull('clock_out_at')
                ->lockForUpdate()
                ->latest('clock_in_at')
                ->first();

            if ($activeLog === null) {
                throw new HttpException(422, 'You cannot clock out before clocking in.');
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
        });

        $user = $user->fresh(['employee', 'roles']);
        UserActivity::forgetCachedDashboard($user);
        $payload = UserActivity::dashboardPayload($user);
        $this->realtimePublisher->broadcastDashboard($user);

        return response()->json([
            'message' => 'Clocked out successfully.',
            'data' => $payload['clock'],
        ]);
    }
}
