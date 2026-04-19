import * as React from "react";

import { cn } from "@/lib/utils";

type ProgressProps = React.HTMLAttributes<HTMLDivElement> & {
    value?: number;
};

export const Progress = React.forwardRef<HTMLDivElement, ProgressProps>(
    ({ className, value = 0, ...props }, ref) => {
        const normalizedValue = Math.max(0, Math.min(100, Number(value) || 0));

        return (
            <div
                ref={ref}
                className={cn(
                    "relative h-2.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-white/10",
                    className,
                )}
                {...props}
            >
                <div
                    className="h-full rounded-full bg-emerald-500 transition-all duration-500 ease-out"
                    style={{ width: `${normalizedValue}%` }}
                />
            </div>
        );
    },
);

Progress.displayName = "Progress";
