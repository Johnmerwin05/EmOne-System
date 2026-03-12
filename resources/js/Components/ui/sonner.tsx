// @ts-nocheck
import { Toaster as Sonner, toast } from 'sonner';

export function Toaster() {
    return (
        <Sonner
            position="top-right"
            expand={false}
            richColors
            closeButton
            toastOptions={{
                className:
                    'group rounded-2xl border border-white/10 bg-slate-950/92 text-slate-100 shadow-2xl backdrop-blur-xl',
                descriptionClassName: 'text-slate-400',
                actionButtonStyle: {
                    background: 'rgba(16, 185, 129, 0.18)',
                    color: '#d1fae5',
                    borderRadius: '0.85rem',
                    border: '1px solid rgba(16, 185, 129, 0.24)',
                },
                cancelButtonStyle: {
                    background: 'rgba(255,255,255,0.06)',
                    color: '#e2e8f0',
                    borderRadius: '0.85rem',
                    border: '1px solid rgba(255,255,255,0.08)',
                },
                style: {
                    background: 'rgba(2, 6, 23, 0.92)',
                    color: '#f8fafc',
                    border: '1px solid rgba(255,255,255,0.10)',
                    backdropFilter: 'blur(20px)',
                },
            }}
            icons={{
                success: <span className="h-2.5 w-2.5 rounded-full bg-emerald-300" />,
                error: <span className="h-2.5 w-2.5 rounded-full bg-rose-300" />,
            }}
        />
    );
}

export { toast };
