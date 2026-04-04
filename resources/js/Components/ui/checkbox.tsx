// @ts-nocheck
import * as React from "react";
import { Check } from "lucide-react";

import { cn } from "@/lib/utils";

export const Checkbox = React.forwardRef(
    (
        {
            className,
            checked = false,
            onCheckedChange,
            onChange,
            value,
            ...props
        },
        ref,
    ) => {
        const handleChange = (event) => {
            onChange?.(event);
            onCheckedChange?.(event.target.checked);
        };

        return (
            <span className="relative inline-flex w-4 h-4 shrink-0">
                <input
                    ref={ref}
                    type="checkbox"
                    checked={checked}
                    onChange={handleChange}
                    className={cn(
                        "peer absolute inset-0 h-4 w-4 cursor-pointer text-foreground appearance-none rounded border border-slate-700/80 bg-slate-950/90 shadow-sm outline-none transition",
                        "focus-visible:ring-2 focus-visible:ring-emerald-400/40 focus-visible:ring-offset-0",
                        "checked:border-emerald-400 checked:bg-emerald-400",
                        "hover:border-slate-600 hover:bg-slate-900",
                        "dark:border-white/20 dark:bg-slate-950/80 dark:hover:border-white/30 dark:hover:bg-slate-950 dark:checked:border-emerald-400 dark:checked:bg-emerald-400",
                        "disabled:cursor-not-allowed disabled:opacity-60",
                        className,
                    )}
                    value={value ?? undefined}
                    {...props}
                />
                <Check className="absolute inset-0 z-10 w-3 h-3 m-auto text-white transition opacity-0 pointer-events-none peer-checked:opacity-100" />
            </span>
        );
    },
);

Checkbox.displayName = "Checkbox";
