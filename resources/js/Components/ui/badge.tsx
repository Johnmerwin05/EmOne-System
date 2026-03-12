import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
    "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors",
    {
        variants: {
            variant: {
                default: "border-white/10 bg-white/10 text-white",
                secondary: "border-slate-400/20 bg-slate-400/10 text-slate-200",
                success: "border-emerald-400/20 bg-emerald-400/10 text-emerald-200",
                warning: "border-amber-400/20 bg-amber-400/10 text-amber-200",
                destructive: "border-rose-400/20 bg-rose-400/10 text-rose-200",
                outline: "border-white/10 text-slate-200",
            },
        },
        defaultVariants: {
            variant: "default",
        },
    },
);

export interface BadgeProps
    extends React.HTMLAttributes<HTMLDivElement>,
        VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
    return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { badgeVariants };
