import type { ReactNode } from "react";
import {
    AlertCircle,
    AlertTriangle,
    CheckCheck,
    Info,
    LoaderCircle,
    X,
} from "lucide-react";

import { cn } from "@/lib/utils";

export type SonnerToastVariant =
    | "default"
    | "success"
    | "error"
    | "warning"
    | "info"
    | "loading";

export type SonnerToastAction = {
    label: ReactNode;
    onClick: () => void;
};

type CustomSonnerToastProps = {
    title: ReactNode;
    description?: ReactNode;
    variant?: SonnerToastVariant;
    action?: SonnerToastAction;
    onClose?: () => void;
    className?: string;
};

const iconMap: Record<SonnerToastVariant, typeof CheckCheck> = {
    default: Info,
    success: CheckCheck,
    error: AlertCircle,
    warning: AlertTriangle,
    info: Info,
    loading: LoaderCircle,
};

export function CustomSonnerToast({
    title,
    description,
    variant = "default",
    action,
    onClose,
    className,
}: CustomSonnerToastProps) {
    const Icon = iconMap[variant];

    return (
        <div
            className={cn(
                "emone-sonner-card",
                `emone-sonner-card--${variant}`,
                className,
            )}
        >
            <div className="emone-sonner-card__row">
                <div className="emone-sonner-card__icon-wrap">
                    <span className="emone-sonner-card__icon">
                        <Icon
                            className={cn(
                                "h-5 w-5",
                                variant === "loading" && "animate-spin",
                            )}
                            strokeWidth={2.4}
                        />
                    </span>
                </div>

                <div className="emone-sonner-card__body">
                    <div className="emone-sonner-card__header">
                        <div className="emone-sonner-card__copy">
                            <div className="emone-sonner-card__title">
                                {title}
                            </div>
                            {description ? (
                                <div className="emone-sonner-card__description">
                                    {description}
                                </div>
                            ) : null}
                        </div>

                        <button
                            type="button"
                            className="emone-sonner-card__close"
                            onClick={onClose}
                            aria-label="Close notification"
                        >
                            <X className="h-5 w-5" strokeWidth={2.2} />
                        </button>
                    </div>

                    {action ? (
                        <div className="emone-sonner-card__footer">
                            <button
                                type="button"
                                className="emone-sonner-card__action"
                                onClick={action.onClick}
                            >
                                {action.label}
                            </button>
                        </div>
                    ) : null}
                </div>
            </div>
        </div>
    );
}
