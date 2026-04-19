// @ts-nocheck
import { useEffect, useMemo, useState } from "react";
import { endOfMonth, format, parseISO, startOfMonth } from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { Badge } from "@/Components/ui/badge";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/Components/ui/select";
import { cn } from "@/lib/utils";
import type { WorkCalendarDayItem } from "@/types/calendar-management";

const weekdayLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function buildMonthDate(year: number, monthIndex: number) {
    return new Date(year, monthIndex, 1);
}

function groupDaysByMonth(days: WorkCalendarDayItem[]) {
    const year = days.length
        ? parseISO(days[0].date).getFullYear()
        : new Date().getFullYear();
    const dayMap = new Map(days.map((day) => [day.date, day]));

    return Array.from({ length: 12 }, (_, index) => {
        const monthStart = startOfMonth(buildMonthDate(year, index));
        const monthEnd = endOfMonth(monthStart);
        const totalDays = monthEnd.getDate();

        return {
            month: index + 1,
            label: format(monthStart, "MMMM"),
            firstOffset:
                parseISO(format(monthStart, "yyyy-MM-dd")).getDay() || 7,
            days: Array.from({ length: totalDays }, (_, dayIndex) => {
                const date = format(
                    new Date(year, index, dayIndex + 1),
                    "yyyy-MM-dd",
                );

                return dayMap.get(date) ?? null;
            }),
        };
    });
}

export function YearCalendarGrid({
    days,
    interactive = false,
    onToggleDay,
}: {
    days: WorkCalendarDayItem[];
    interactive?: boolean;
    onToggleDay?: (day: WorkCalendarDayItem) => void;
}) {
    const months = useMemo(() => groupDaysByMonth(days), [days]);
    const year = days.length
        ? parseISO(days[0].date).getFullYear()
        : new Date().getFullYear();
    const todayIso = format(new Date(), "yyyy-MM-dd");
    const defaultMonthIndex = useMemo(() => {
        const today = new Date();

        return today.getFullYear() === year ? today.getMonth() : 0;
    }, [year]);
    const [activeMonthIndex, setActiveMonthIndex] = useState(defaultMonthIndex);

    useEffect(() => {
        setActiveMonthIndex(defaultMonthIndex);
    }, [defaultMonthIndex, year]);

    const activeMonth = months[activeMonthIndex];

    if (!activeMonth) {
        return null;
    }

    return (
        <section className="p-4 border rounded-3xl border-slate-200/70 bg-white/85 backdrop-blur-xl dark:border-white/10 dark:bg-white/5 sm:p-5">
            <div className="flex flex-col gap-4 mb-5 lg:flex-row lg:items-start lg:justify-between">
                <div>
                    <h3 className="text-lg font-semibold text-slate-950 dark:text-white">
                        Company Calendar
                    </h3>
                    <p className="text-xs uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">
                        Monthly view
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() =>
                            setActiveMonthIndex((current) =>
                                current === 0 ? 11 : current - 1,
                            )
                        }
                        className="inline-flex items-center justify-center w-20 h-10 transition bg-white border rounded-2xl border-slate-200/70 text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
                    >
                        <ChevronLeft className="w-4 h-4" />
                    </button>
                    <Select
                        value={String(activeMonthIndex)}
                        onValueChange={(value) =>
                            setActiveMonthIndex(Number(value))
                        }
                    >
                        <SelectTrigger className="h-10 min-w-40 rounded-2xl border-slate-200/70 bg-white/80 text-slate-950 dark:border-white/10 dark:bg-white/5 dark:text-white">
                            <SelectValue placeholder="Select month" />
                        </SelectTrigger>
                        <SelectContent>
                            {months.map((month, index) => (
                                <SelectItem
                                    key={month.month}
                                    value={String(index)}
                                >
                                    {month.label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <button
                        type="button"
                        onClick={() =>
                            setActiveMonthIndex((current) =>
                                current === 11 ? 0 : current + 1,
                            )
                        }
                        className="inline-flex items-center justify-center w-20 h-10 transition bg-white border rounded-2xl border-slate-200/70 text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
                    >
                        <ChevronRight className="w-4 h-4" />
                    </button>
                </div>
            </div>

            <div className="grid gap-3 mb-5 md:grid-cols-4">
                <LegendChip tone="emerald" label="Working day" />
                <LegendChip tone="slate" label="Weekend" />
                <LegendChip tone="rose" label="Regular Holiday" />
                <LegendChip tone="amber" label="Special Non-Working Holiday" />
                <LegendChip tone="violet" label="Special Working Holiday" />
                <LegendChip tone="fuchsia" label="Company Holiday" />
                <LegendChip tone="teal" label="Company Event" />
                <LegendChip tone="sky" label="Current day" />
            </div>

            <div className="flex items-center justify-between gap-3 mb-4">
                <div>
                    <h4 className="text-xl font-semibold text-slate-950 dark:text-white">
                        {activeMonth.label}
                    </h4>
                    <p className="text-xs uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">
                        {year}
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-7 gap-2 mb-2">
                {weekdayLabels.map((label) => (
                    <div
                        key={label}
                        className="text-center text-[11px] font-medium uppercase tracking-[0.18em] text-slate-400"
                    >
                        {label}
                    </div>
                ))}
            </div>

            <div className="grid grid-cols-7 gap-2">
                {Array.from({ length: activeMonth.firstOffset - 1 }).map(
                    (_, index) => (
                        <div
                            key={`filler-${activeMonth.month}-${index}`}
                            className="aspect-square w-full rounded-2xl border border-dashed border-slate-200/50 bg-slate-50/60 dark:border-white/5 dark:bg-white/[0.02]"
                        />
                    ),
                )}

                {activeMonth.days.map((day) => {
                    if (!day) {
                        return null;
                    }

                    const clickable = interactive && onToggleDay;
                    const schedule = day.employee_schedule;
                    const isWeekend = day.day_of_week >= 6;
                    const isToday = day.date === todayIso;
                    const holidayType = day.holiday?.holiday_type;
                    const toneClass = isToday
                        ? "border-sky-300/50 bg-sky-500/10 text-sky-800 ring-2 ring-sky-400 ring-offset-2 ring-offset-white dark:border-sky-400/30 dark:bg-sky-500/10 dark:text-sky-100 dark:ring-offset-slate-950"
                        : holidayType === "regular_holiday"
                          ? "border-rose-300/40 bg-rose-500/10 text-rose-700 dark:border-rose-400/20 dark:bg-rose-500/10 dark:text-rose-200"
                          : holidayType === "special_non_working_holiday"
                          ? "border-amber-300/40 bg-amber-500/10 text-amber-800 dark:border-amber-400/20 dark:bg-amber-500/10 dark:text-amber-100"
                            : holidayType === "special_working_holiday"
                              ? "border-violet-300/40 bg-violet-500/10 text-violet-700 dark:border-violet-400/20 dark:bg-violet-500/10 dark:text-violet-200"
                              : holidayType === "company_holiday"
                                ? "border-fuchsia-300/40 bg-fuchsia-500/10 text-fuchsia-700 dark:border-fuchsia-400/20 dark:bg-fuchsia-500/10 dark:text-fuchsia-200"
                                : holidayType === "company_event"
                                  ? "border-teal-300/40 bg-teal-500/10 text-teal-700 dark:border-teal-400/20 dark:bg-teal-500/10 dark:text-teal-100"
                              : isWeekend
                                ? "border-slate-300/80 bg-slate-100/90 text-slate-600 dark:border-white/15 dark:bg-slate-900/80 dark:text-slate-300"
                                : day.is_working_day
                                  ? "border-emerald-300/30 bg-emerald-500/10 text-emerald-800 dark:border-emerald-400/20 dark:bg-emerald-500/10 dark:text-emerald-100"
                                  : "border-slate-200/70 bg-slate-100/80 text-slate-600 dark:border-white/10 dark:bg-slate-950/60 dark:text-slate-300";
                    const scheduleTextClass = isToday
                        ? "text-sky-950 dark:text-white"
                        : "text-slate-900 dark:text-white";
                    const timeTextClass = isToday
                        ? "text-sky-700 dark:text-sky-100"
                        : "text-slate-600 dark:text-slate-300";

                    return (
                        <button
                            key={day.date}
                            type="button"
                            disabled={!clickable}
                            onClick={() => clickable && onToggleDay(day)}
                            className={cn(
                                "flex aspect-square w-full flex-col items-start justify-between rounded-2xl border p-2 text-left transition",
                                toneClass,
                                clickable
                                    ? "hover:-translate-y-0.5 hover:border-sky-300/40 hover:bg-sky-500/10"
                                    : "cursor-default",
                            )}
                        >
                            <div className="flex items-start justify-between w-full gap-2">
                                <span className="text-sm font-semibold">
                                    {day.day_of_month}
                                </span>
                            </div>

                            <div className="w-full space-y-1">
                                {day.holiday ? (
                                    <p className="line-clamp-2 text-[11px] font-medium leading-4">
                                        {day.holiday.name}
                                    </p>
                                ) : schedule ? (
                                    <>
                                        <p
                                            className={cn(
                                                "line-clamp-1 text-[11px] font-medium leading-4",
                                                scheduleTextClass,
                                            )}
                                        >
                                            {schedule.name}
                                        </p>
                                        <p
                                            className={cn(
                                                "text-[8px] leading-4",
                                                timeTextClass,
                                            )}
                                        >
                                            {schedule.time_in} -{" "}
                                            {schedule.time_out}
                                        </p>
                                    </>
                                ) : null}
                            </div>
                        </button>
                    );
                })}
            </div>
        </section>
    );
}

function LegendChip({
    tone,
    label,
}: {
    tone:
        | "emerald"
        | "slate"
        | "rose"
        | "amber"
        | "violet"
        | "fuchsia"
        | "teal"
        | "sky";
    label: string;
}) {
    const styles = {
        emerald:
            "border-emerald-300/30 bg-emerald-500/10 text-emerald-800 dark:border-emerald-400/20 dark:text-emerald-100",
        slate: "border-slate-300/80 bg-slate-100/90 text-slate-700 dark:border-white/15 dark:bg-slate-900/80 dark:text-slate-300",
        rose: "border-rose-300/40 bg-rose-500/10 text-rose-700 dark:border-rose-400/20 dark:text-rose-200",
        amber: "border-amber-300/40 bg-amber-500/10 text-amber-800 dark:border-amber-400/20 dark:text-amber-100",
        violet: "border-violet-300/40 bg-violet-500/10 text-violet-700 dark:border-violet-400/20 dark:text-violet-200",
        fuchsia:
            "border-fuchsia-300/40 bg-fuchsia-500/10 text-fuchsia-700 dark:border-fuchsia-400/20 dark:text-fuchsia-200",
        teal: "border-teal-300/40 bg-teal-500/10 text-teal-700 dark:border-teal-400/20 dark:text-teal-100",
        sky: "border-sky-300/40 bg-sky-500/10 text-sky-700 ring-2 ring-sky-400 ring-offset-2 ring-offset-white dark:border-sky-400/20 dark:text-sky-200 dark:ring-offset-slate-950",
    };

    return (
        <div
            className={cn(
                "rounded-2xl border px-4 py-3 text-sm font-medium",
                styles[tone],
            )}
        >
            {label}
        </div>
    );
}
