export interface RealtimeNotificationItem {
    id: string;
    title: string;
    body: string;
    url: string | null;
    category: string;
    created_at: string | null;
    read_at: string | null;
}

export interface NotificationCollectionResponse {
    message: string;
    data: RealtimeNotificationItem[];
    unread_count: number;
}
