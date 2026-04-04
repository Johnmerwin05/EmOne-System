// @ts-nocheck
import { Clock3 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Button } from "@/Components/ui/button";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/Components/ui/popover";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/Components/ui/select";
import { cn } from "@/lib/utils";

const HOURS = Array.from({ length: 12 }, (_, index) =>
    String(index + 1).padStart(2, "0"),
);
const MINUTES = Array.from({ length: 60 }, (_, index) =>
    String(index).padStart(2, "0"),
);
const PERIODS = ["AM", "PM"];

function parseTimeParts(value) {
    if (!value || !/^\d{2}:\d{2}$/.test(value)) {
        return { hour12: "09", minute: "00", period: "AM" };
    }

    const [hourString, minute] = value.split(":");
    const hour = Number(hourString);
    const period = hour >= 12 ? "PM" : "AM";
    const normalizedHour = hour % 12 || 12;

    return {
        hour12: String(normalizedHour).padStart(2, "0"),
        minute,
        period,
    };
}

function toDisplayValue(value) {
    const { hour12, minute, period } = parseTimeParts(value);
    return `${hour12}:${minute} ${period}`;
}

function toTwentyFourHour(hour12, minute, period) {
    const parsedHour = Number(hour12);
    let hour = parsedHour % 12;

    if (period === "PM") {
        hour += 12;
    }

    return `${String(hour).padStart(2, "0")}:${minute}`;
}

export function TimePicker({
    value,
    onChange,
    placeholder = "Pick a time",
    className,
}) {
    const initialParts = useMemo(() => parseTimeParts(value), [value]);
    const [hour12, setHour12] = useState(initialParts.hour12);
    const [minute, setMinute] = useState(initialParts.minute);
    const [period, setPeriod] = useState(initialParts.period);

    useEffect(() => {
        setHour12(initialParts.hour12);
        setMinute(initialParts.minute);
        setPeriod(initialParts.period);
    }, [initialParts]);

    const commitValue = (nextHour12, nextMinute, nextPeriod) => {
        onChange?.(toTwentyFourHour(nextHour12, nextMinute, nextPeriod));
    };

    return (
        <Popover>
            <PopoverTrigger asChild>
                <Button
                    type="button"
                    variant="outline"
                    className={cn(
                        "h-11 w-full justify-between rounded-2xl border border-slate-300/70 bg-slate-800 px-3 text-left font-normal text-white shadow-sm hover:bg-slate-700 hover:text-slate-300 dark:border-white/10 dark:bg-slate-950/50 dark:text-white dark:hover:bg-white/10 dark:hover:text-white",
                        !value && "text-white/70 dark:text-white/70",
                        className,
                    )}
                >
                    <span className="truncate">
                        {value ? toDisplayValue(value) : placeholder}
                    </span>
                    <Clock3 className="w-4 h-4 shrink-0 text-slate-500 dark:text-slate-400" />
                </Button>
            </PopoverTrigger>

            <PopoverContent
                align="start"
                sideOffset={10}
                className="w-auto min-w-[18rem] overflow-hidden rounded-[1.25rem] border border-slate-200/70 bg-white/95 p-0 text-slate-800 shadow-2xl shadow-slate-300/30 dark:border-white/10 dark:bg-slate-950/95 dark:text-slate-100 dark:shadow-black/40"
            >
                <div className="px-4 py-4 border-b border-slate-200/70 dark:border-white/10">
                    <p className="text-sm font-medium text-slate-900 dark:text-white">
                        Select time
                    </p>
                    <p className="mt-1 text-xs uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
                        Time picker
                    </p>
                </div>

                <div className="grid grid-cols-[1fr_1fr_auto] gap-3 p-4">
                    <Select
                        value={hour12}
                        onValueChange={(nextHour12) => {
                            setHour12(nextHour12);
                            commitValue(nextHour12, minute, period);
                        }}
                    >
                        <SelectTrigger className="h-11 rounded-2xl border-slate-200/70 bg-white/90 text-slate-800 dark:border-white/10 dark:bg-white/5 dark:text-slate-100">
                            <SelectValue placeholder="Hour" />
                        </SelectTrigger>
                        <SelectContent className="max-h-72">
                            {HOURS.map((entry) => (
                                <SelectItem key={entry} value={entry}>
                                    {entry}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    <Select
                        value={minute}
                        onValueChange={(nextMinute) => {
                            setMinute(nextMinute);
                            commitValue(hour12, nextMinute, period);
                        }}
                    >
                        <SelectTrigger className="h-11 rounded-2xl border-slate-200/70 bg-white/90 text-slate-800 dark:border-white/10 dark:bg-white/5 dark:text-slate-100">
                            <SelectValue placeholder="Minute" />
                        </SelectTrigger>
                        <SelectContent className="max-h-72">
                            {MINUTES.map((entry) => (
                                <SelectItem key={entry} value={entry}>
                                    {entry}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    <Select
                        value={period}
                        onValueChange={(nextPeriod) => {
                            setPeriod(nextPeriod);
                            commitValue(hour12, minute, nextPeriod);
                        }}
                    >
                        <SelectTrigger className="h-11 min-w-20 rounded-2xl border-slate-200/70 bg-white/90 text-slate-800 dark:border-white/10 dark:bg-white/5 dark:text-slate-100">
                            <SelectValue placeholder="AM/PM" />
                        </SelectTrigger>
                        <SelectContent>
                            {PERIODS.map((entry) => (
                                <SelectItem key={entry} value={entry}>
                                    {entry}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
            </PopoverContent>
        </Popover>
    );
}
