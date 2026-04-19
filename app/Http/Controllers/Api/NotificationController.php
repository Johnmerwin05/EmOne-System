<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Support\RealtimePublisher;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Notifications\DatabaseNotification;

class NotificationController extends Controller
{
    public function __construct(protected RealtimePublisher $realtimePublisher) {}

    public function index(Request $request): JsonResponse
    {
        $limit = max(1, min(20, (int) $request->integer('limit', 8)));
        $user = $request->user();

        return response()->json([
            'message' => 'Notifications fetched successfully.',
            'data' => $user->notifications()
                ->latest()
                ->limit($limit)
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
                ->values(),
            'unread_count' => $user->unreadNotifications()->count(),
        ]);
    }

    public function markAllRead(Request $request): JsonResponse
    {
        $user = $request->user();

        $user->unreadNotifications->markAsRead();
        $this->realtimePublisher->broadcastNotifications($user);

        return response()->json([
            'message' => 'Notifications marked as read.',
        ]);
    }

    public function markRead(Request $request, string $notification): JsonResponse
    {
        $user = $request->user();
        /** @var DatabaseNotification $notificationModel */
        $notificationModel = $user->notifications()->whereKey($notification)->firstOrFail();

        if (! $notificationModel->read_at) {
            $notificationModel->markAsRead();
            $this->realtimePublisher->broadcastNotifications($user);
        }

        return response()->json([
            'message' => 'Notification marked as read.',
        ]);
    }
}
