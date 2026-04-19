import type { ReactNode } from "react";
import {
    toast as sonner,
    type ExternalToast,
    type ToasterProps,
} from "sonner";

import {
    CustomSonnerToast,
    type SonnerToastAction,
    type SonnerToastVariant,
} from "@/Components/ui/sonner-toast";

type SonnerToastInput = ReactNode;

type CustomSonnerToastOptions = Omit<
    ExternalToast,
    "action" | "description"
> & {
    description?: ReactNode;
    action?: SonnerToastAction;
};

type RenderToastOptions = CustomSonnerToastOptions & {
    variant?: SonnerToastVariant;
};

function renderToast(title: SonnerToastInput, options: RenderToastOptions = {}) {
    const { action, description, variant = "default", ...toastOptions } = options;

    return sonner.custom(
        (id) => (
            <CustomSonnerToast
                title={title}
                description={description}
                action={action}
                variant={variant}
                onClose={() => sonner.dismiss(id)}
            />
        ),
        {
            ...toastOptions,
            unstyled: true,
            className: "emone-sonner-shell",
        },
    );
}

export const sonnerToast = Object.assign(
    (title: SonnerToastInput, options?: CustomSonnerToastOptions) =>
        renderToast(title, options),
    {
        success: (title: SonnerToastInput, options?: CustomSonnerToastOptions) =>
            renderToast(title, { ...options, variant: "success" }),
        error: (title: SonnerToastInput, options?: CustomSonnerToastOptions) =>
            renderToast(title, { ...options, variant: "error" }),
        warning: (title: SonnerToastInput, options?: CustomSonnerToastOptions) =>
            renderToast(title, { ...options, variant: "warning" }),
        info: (title: SonnerToastInput, options?: CustomSonnerToastOptions) =>
            renderToast(title, { ...options, variant: "info" }),
        loading: (title: SonnerToastInput, options?: CustomSonnerToastOptions) =>
            renderToast(title, { ...options, variant: "loading" }),
        dismiss: (id?: string | number) => sonner.dismiss(id),
        getHistory: sonner.getHistory,
        getToasts: sonner.getToasts,
    },
) as typeof sonner & {
    (
        title: SonnerToastInput,
        options?: CustomSonnerToastOptions,
    ): string | number;
};

export type CustomSonnerToasterProps = Omit<
    ToasterProps,
    "toastOptions" | "closeButton"
>;
