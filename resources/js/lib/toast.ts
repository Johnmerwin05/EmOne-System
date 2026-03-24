import type { ReactNode } from "react";
import { sileo, type SileoButton, type SileoOptions, type SileoPosition } from "sileo";

type ToastInput = string | ReactNode;

type ToastOptions = Omit<SileoOptions, "title" | "description"> & {
    description?: ReactNode;
};

type PromiseToastDescriptor<T = unknown> =
    | {
          title: ToastInput;
          description?: ReactNode | ((value: T) => ReactNode);
      }
    | ((value: T) => {
          title: ToastInput;
          description?: ReactNode;
      });

interface PromiseToastOptions<T = unknown> {
    loading: {
        title: ToastInput;
        description?: ReactNode;
    };
    success: PromiseToastDescriptor<T>;
    error: PromiseToastDescriptor<unknown>;
    position?: SileoPosition;
}

function toTitle(value: ToastInput) {
    return typeof value === "string" ? value : undefined;
}

function toDescription(value: ToastInput, description?: ReactNode) {
    if (description !== undefined) {
        return description;
    }

    return typeof value === "string" ? undefined : value;
}

function buildToastOptions(title: ToastInput, options: ToastOptions = {}): SileoOptions {
    return {
        ...options,
        title: toTitle(title),
        description: toDescription(title, options.description),
    };
}

function resolvePromiseDescriptor<T>(
    descriptor: PromiseToastDescriptor<T>,
    value: T,
): SileoOptions {
    const resolved = typeof descriptor === "function" ? descriptor(value) : descriptor;

    return {
        title: toTitle(resolved.title),
        description: toDescription(
            resolved.title,
            typeof resolved.description === "function"
                ? resolved.description(value)
                : resolved.description,
        ),
    };
}

export const toast = {
    show(title: ToastInput, options?: ToastOptions) {
        return sileo.show(buildToastOptions(title, options));
    },
    success(title: ToastInput, options?: ToastOptions) {
        return sileo.success(buildToastOptions(title, options));
    },
    error(title: ToastInput, options?: ToastOptions) {
        return sileo.error(buildToastOptions(title, options));
    },
    warning(title: ToastInput, options?: ToastOptions) {
        return sileo.warning(buildToastOptions(title, options));
    },
    info(title: ToastInput, options?: ToastOptions) {
        return sileo.info(buildToastOptions(title, options));
    },
    action(
        title: ToastInput,
        options?: ToastOptions & { button?: SileoButton },
    ) {
        return sileo.action(buildToastOptions(title, options));
    },
    promise<T>(
        promise: Promise<T> | (() => Promise<T>),
        options: PromiseToastOptions<T>,
    ) {
        return sileo.promise(promise, {
            position: options.position,
            loading: buildToastOptions(options.loading.title, {
                description: options.loading.description,
                duration: null,
            }),
            success: (value) => resolvePromiseDescriptor(options.success, value),
            error: (error) => resolvePromiseDescriptor(options.error, error),
        });
    },
    dismiss(id: string) {
        sileo.dismiss(id);
    },
    clear(position?: SileoPosition) {
        sileo.clear(position);
    },
};

export function getErrorMessage(error: any, fallback: string) {
    return error?.response?.data?.message || fallback;
}
