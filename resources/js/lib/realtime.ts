import { usePage } from '@inertiajs/react';
import { useEffect } from 'react';
import type { PageProps } from '@/types';

export type RealtimeUpdateEvent = {
    type: string;
    payload: Record<string, any>;
};

export function useUserRealtime(
    handler: (event: RealtimeUpdateEvent) => void,
    enabled = true,
) {
    const { props } = usePage<PageProps>();
    const channelName = props.realtime?.user_channel;

    useEffect(() => {
        if (!enabled || !channelName || !window.Echo) {
            return;
        }

        const channel = window.Echo.private(channelName);
        channel.listen('.realtime.update', handler);

        return () => {
            channel.stopListening('.realtime.update');
            window.Echo?.leave(channelName);
        };
    }, [channelName, enabled, handler]);
}
