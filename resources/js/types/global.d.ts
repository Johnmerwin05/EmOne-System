import { PageProps as InertiaPageProps } from '@inertiajs/core';
import { AxiosInstance } from 'axios';
import Echo from 'laravel-echo';
import { PageProps as AppPageProps } from './';
import Pusher from 'pusher-js';

declare global {
    interface Window {
        axios: AxiosInstance;
        Echo?: Echo<'reverb'>;
        Pusher: typeof Pusher;
    }

    /* eslint-disable no-var */
    var route: (...args: any[]) => any;
}

declare module '@inertiajs/core' {
    interface PageProps extends InertiaPageProps, AppPageProps {}
}
