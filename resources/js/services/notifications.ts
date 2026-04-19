import { api } from '@/services/api';
import type { ApiMessageResponse } from '@/types/api';
import type { NotificationCollectionResponse } from '@/types/notification';

export function fetchNotifications(limit = 8) {
    return api.get<NotificationCollectionResponse>('/api/notifications', {
        params: { limit },
    });
}

export function markAllNotificationsRead() {
    return api.post<ApiMessageResponse>('/api/notifications/mark-all-read');
}

export function markNotificationRead(notificationId: string) {
    return api.post<ApiMessageResponse>(
        `/api/notifications/${notificationId}/read`,
    );
}
