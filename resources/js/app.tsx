import '../css/app.css';
import './bootstrap';

import { Toaster } from '@/Components/ui/toaster';
import { initializeTheme } from '@/hooks/use-theme';
import { createInertiaApp } from '@inertiajs/react';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import { createRoot } from 'react-dom/client';

const appName = import.meta.env.VITE_APP_NAME || 'Laravel';
const pages = import.meta.glob('./Pages/**/*.tsx');
const pageCache = new Map<string, Promise<unknown>>();

initializeTheme();

createInertiaApp({
    title: (title) => `${title} - ${appName}`,
    resolve: (name) => {
        const pageName = `./Pages/${name}.tsx`;
        const cached = pageCache.get(pageName);

        if (cached) {
            return cached;
        }

        const resolved = resolvePageComponent(pageName, pages);
        pageCache.set(pageName, resolved);

        return resolved;
    },
    setup({ el, App, props }) {
        const root = createRoot(el);

        root.render(
            <>
                <App {...props} />
                <Toaster />
            </>,
        );
    },
    progress: {
        color: '#4B5563',
    },
});
