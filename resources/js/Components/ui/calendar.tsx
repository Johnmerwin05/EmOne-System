// @ts-nocheck
import * as React from "react";
import { DayPicker } from "react-day-picker";

import { buttonVariants } from "@/Components/ui/button";
import { cn } from "@/lib/utils";

export function Calendar({
    className,
    classNames,
    showOutsideDays = true,
    ...props
}) {
    return (
        <DayPicker
            showOutsideDays={showOutsideDays}
            hideNavigation
            className={cn("p-3", className)}
            classNames={{
                months: "flex flex-col",
                month: "flex flex-col gap-4",
                month_caption: "hidden",
                caption_label: "hidden",
                nav: "hidden",

                month_grid: "w-full border-collapse",
                weekdays: "grid grid-cols-7",
                weekday:
                    "flex h-9 w-9 items-center justify-center text-[0.8rem] font-medium text-slate-400",
                week: "grid grid-cols-7",
                day: "flex h-9 w-9 items-center justify-center p-0 text-sm",
                day_button: cn(
                    buttonVariants({ variant: "ghost" }),
                    "h-9 w-9 rounded-xl p-0 font-normal text-slate-200 transition-colors hover:bg-white/10 hover:text-white aria-selected:opacity-100",
                ),
                selected:
                    "bg-emerald-500 text-slate-950 hover:bg-emerald-400 hover:text-slate-950 focus:bg-emerald-400 focus:text-slate-950",
                today: "bg-white/10 text-white",
                outside:
                    "text-slate-600 opacity-50 aria-selected:bg-white/10 aria-selected:text-slate-500",
                disabled: "text-slate-600 opacity-50",
                range_middle:
                    "aria-selected:bg-white/10 aria-selected:text-white",
                hidden: "invisible",
                ...classNames,
            }}
            {...props}
        />
    );
}
