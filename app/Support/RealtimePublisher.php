<?php

namespace App\Support;

use App\Events\RealtimeUpdate;
use App\Models\LeaveRequest;
use App\Models\User;
use App\Notifications\SystemRealtimeNotification;
use Illuminate\Support\Collection;

class RealtimePublisher
{
    public function broadcastDashboard(User $user): void
    {
        broadcast(new RealtimeUpdate(
            userId: $user->id,
            type: 'dashboard.activity.updated',
            payload: [
                'activity' => UserActivity::dashboardPayload($user->fresh(['employee', 'roles'])),
            ],
        ));
    }

    public function broadcastNotifications(User $user): void
    {
        broadcast(new RealtimeUpdate(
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
        ));
    }

    public function notifyUsers(iterable $users, string $title, string $body, ?string $url = null, string $category = 'system', array $meta = []): void
    {
        $uniqueUsers = Collection::make($users)
            ->filter(fn ($user) => $user instanceof User)
            ->unique('id')
            ->values();

        foreach ($uniqueUsers as $user) {
            $user->notify(new SystemRealtimeNotification($title, $body, $url, $category, $meta));
            $this->broadcastNotifications($user);
        }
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
            broadcast(new RealtimeUpdate(
                userId: $user->id,
                type: 'leave.requests.changed',
                payload: [
                    'leave_request_id' => $leaveRequest->id,
                    'status' => $leaveRequest->status,
                ],
            ));

            broadcast(new RealtimeUpdate(
                userId: $user->id,
                type: 'approvals.changed',
                payload: [
                    'leave_request_id' => $leaveRequest->id,
                    'status' => $leaveRequest->status,
                ],
            ));
        }
    }
}
