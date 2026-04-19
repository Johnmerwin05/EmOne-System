<?php

namespace App\Support;

use App\Events\RealtimeUpdate;
use App\Models\LeaveRequest;
use App\Models\OvertimeRequest;
use App\Models\User;
use App\Notifications\SystemRealtimeNotification;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Log;
use Throwable;

class RealtimePublisher
{
    public function broadcastUsers(iterable $users, string $type, array $payload = []): void
    {
        $this->uniqueUsers($users)->each(function (User $user) use ($type, $payload) {
            $this->safeBroadcast(new RealtimeUpdate(
                userId: $user->id,
                type: $type,
                payload: $payload,
            ), $type);
        });
    }

    public function broadcastDashboard(User $user): void
    {
        $this->safeBroadcast(new RealtimeUpdate(
            userId: $user->id,
            type: 'dashboard.activity.updated',
            payload: [
                'activity' => UserActivity::dashboardPayload($user->fresh(['employee', 'roles'])),
            ],
        ), 'dashboard.activity.updated');
    }

    public function broadcastNotifications(User $user): void
    {
        $this->safeBroadcast(new RealtimeUpdate(
            userId: $user->id,
            type: 'notifications.changed',
            payload: [
                'unread_count' => $user->unreadNotifications()->count(),
                'items' => $user->notifications()
                    ->latest()
                    ->limit(8)
                    ->get()
                    ->map(fn ($notification) => [
                        'id' => $notification->id,
                        'title' => $notification->data['title'] ?? 'Notification',
                        'body' => $notification->data['body'] ?? '',
                        'url' => $notification->data['url'] ?? null,
                        'category' => $notification->data['category'] ?? 'system',
                        'created_at' => optional($notification->created_at)->toIso8601String(),
                        'read_at' => optional($notification->read_at)->toIso8601String(),
                    ])
                    ->values()
                    ->all(),
            ],
        ), 'notifications.changed');
    }

    public function notifyUsers(iterable $users, string $title, string $body, ?string $url = null, string $category = 'system', array $meta = []): void
    {
        $uniqueUsers = $this->uniqueUsers($users);

        foreach ($uniqueUsers as $user) {
            $user->notify(new SystemRealtimeNotification($title, $body, $url, $category, $meta));
            $this->broadcastNotifications($user);
        }
    }

    public function broadcastPortalAttendanceReportsChanged(User $user, ?int $reportId = null): void
    {
        $this->safeBroadcast(new RealtimeUpdate(
            userId: $user->id,
            type: 'portal.attendance.reports.changed',
            payload: [
                'report_id' => $reportId,
            ],
        ), 'portal.attendance.reports.changed');
    }

    public function broadcastLeaveRequestChanged(LeaveRequest $leaveRequest): void
    {
        $leaveRequest->loadMissing([
            'employee.user.roles',
            'currentApprover.employee',
            'finalApprover.employee',
        ]);

        $users = collect([
            $leaveRequest->employee?->user,
            $leaveRequest->currentApprover,
            $leaveRequest->finalApprover,
        ])
            ->filter()
            ->unique('id')
            ->values();

        foreach ($users as $user) {
            $this->safeBroadcast(new RealtimeUpdate(
                userId: $user->id,
                type: 'leave.requests.changed',
                payload: [
                    'leave_request_id' => $leaveRequest->id,
                    'status' => $leaveRequest->status,
                ],
            ), 'leave.requests.changed');

            $this->safeBroadcast(new RealtimeUpdate(
                userId: $user->id,
                type: 'approvals.changed',
                payload: [
                    'leave_request_id' => $leaveRequest->id,
                    'status' => $leaveRequest->status,
                ],
            ), 'approvals.changed');
        }
    }

    public function broadcastOvertimeRequestChanged(OvertimeRequest $overtimeRequest): void
    {
        $overtimeRequest->loadMissing([
            'employee.user.roles',
            'currentApprover.employee',
            'finalApprover.employee',
        ]);

        $users = collect([
            $overtimeRequest->employee?->user,
            $overtimeRequest->currentApprover,
            $overtimeRequest->finalApprover,
        ])
            ->filter()
            ->unique('id')
            ->values();

        foreach ($users as $user) {
            $this->safeBroadcast(new RealtimeUpdate(
                userId: $user->id,
                type: 'overtime.requests.changed',
                payload: [
                    'overtime_request_id' => $overtimeRequest->id,
                    'status' => $overtimeRequest->status,
                ],
            ), 'overtime.requests.changed');

            $this->safeBroadcast(new RealtimeUpdate(
                userId: $user->id,
                type: 'approvals.changed',
                payload: [
                    'overtime_request_id' => $overtimeRequest->id,
                    'status' => $overtimeRequest->status,
                ],
            ), 'approvals.changed');
        }
    }

    protected function safeBroadcast(RealtimeUpdate $event, string $eventType): void
    {
        try {
            broadcast($event);
        } catch (Throwable $exception) {
            Log::warning('Realtime broadcast skipped because the broadcast server is unavailable.', [
                'event' => $eventType,
                'connection' => config('broadcasting.default'),
                'message' => $exception->getMessage(),
            ]);
        }
    }

    protected function uniqueUsers(iterable $users): Collection
    {
        return Collection::make($users)
            ->filter(fn ($user) => $user instanceof User)
            ->unique('id')
            ->values();
    }
}
