// @ts-nocheck
import { Check, ChevronDown, X } from "lucide-react";
import { useMemo, useState } from "react";

import { Badge } from "@/Components/ui/badge";
import { Button } from "@/Components/ui/button";
import { Checkbox } from "@/Components/ui/checkbox";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/Components/ui/popover";
import { cn } from "@/lib/utils";

type MultiSelectOption = {
    value: string;
    label: string;
    disabled?: boolean;
};

type MultiSelectProps = {
    options: MultiSelectOption[];
    value: string[];
    onValueChange: (value: string[]) => void;
    placeholder?: string;
    searchPlaceholder?: string;
    emptyMessage?: string;
    className?: string;
    disabled?: boolean;
    maxCount?: number;
};

export function MultiSelect({
    options,
    value,
    onValueChange,
    placeholder = "Select options",
    searchPlaceholder = "Search...",
    emptyMessage = "No options found.",
    className,
    disabled = false,
    maxCount = 2,
}: MultiSelectProps) {
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState("");

    const selectedValues = useMemo(() => value ?? [], [value]);
    const selectedOptions = useMemo(
        () => options.filter((option) => selectedValues.includes(option.value)),
        [options, selectedValues],
    );
    const filteredOptions = useMemo(() => {
        const keyword = search.trim().toLowerCase();

        if (!keyword) {
            return options;
        }

        return options.filter((option) =>
            option.label.toLowerCase().includes(keyword),
        );
    }, [options, search]);

    function toggleOption(nextValue: string) {
        if (selectedValues.includes(nextValue)) {
            onValueChange(selectedValues.filter((item) => item !== nextValue));
            return;
        }

        onValueChange([...selectedValues, nextValue]);
    }

    function clearOption(nextValue: string) {
        onValueChange(selectedValues.filter((item) => item !== nextValue));
    }

    const summaryLabel = (() => {
        if (!selectedOptions.length) {
            return placeholder;
        }

        if (selectedOptions.length <= maxCount) {
            return selectedOptions.map((option) => option.label).join(", ");
        }

        return `${selectedOptions.length} selected`;
    })();

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <Button
                    type="button"
                    variant="outline"
                    disabled={disabled}
                    className={cn(
                        "h-auto min-h-11 w-full justify-between rounded-2xl border-slate-200/70 bg-white/80 px-3 py-2 text-left text-slate-950 hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-white dark:hover:bg-white/10",
                        className,
                    )}
                >
                    <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                            {summaryLabel}
                        </p>
                        {selectedOptions.length ? (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                                {selectedOptions.slice(0, maxCount).map((option) => (
                                    <Badge
                                        key={option.value}
                                        variant="secondary"
                                        className="gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] text-emerald-700 hover:bg-emerald-500/10 dark:bg-emerald-400/10 dark:text-emerald-200"
                                    >
                                        <span className="truncate max-w-[9rem]">
                                            {option.label}
                                        </span>
                                        <span
                                            role="button"
                                            tabIndex={0}
                                            onClick={(event) => {
                                                event.preventDefault();
                                                event.stopPropagation();
                                                clearOption(option.value);
                                            }}
                                            onKeyDown={(event) => {
                                                if (
                                                    event.key === "Enter" ||
                                                    event.key === " "
                                                ) {
                                                    event.preventDefault();
                                                    event.stopPropagation();
                                                    clearOption(option.value);
                                                }
                                            }}
                                            className="rounded-full p-0.5 hover:bg-emerald-500/20"
                                        >
                                            <X className="h-3 w-3" />
                                        </span>
                                    </Badge>
                                ))}
                                {selectedOptions.length > maxCount ? (
                                    <Badge
                                        variant="secondary"
                                        className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[11px] text-slate-700 dark:bg-white/10 dark:text-slate-200"
                                    >
                                        +{selectedOptions.length - maxCount} more
                                    </Badge>
                                ) : null}
                            </div>
                        ) : null}
                    </div>
                    <ChevronDown className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-300" />
                </Button>
            </PopoverTrigger>
            <PopoverContent
                align="start"
                className="w-[var(--radix-popover-trigger-width)] min-w-[18rem] rounded-3xl border border-slate-200 bg-white p-0 text-slate-950 shadow-[0_24px_80px_rgba(15,23,42,0.16)] dark:border-white/10 dark:bg-slate-950 dark:text-white"
            >
                <div className="border-b border-slate-200/80 p-3 dark:border-white/10">
                    <input
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder={searchPlaceholder}
                        className="h-10 w-full rounded-2xl border border-slate-200 bg-white px-3 text-sm text-slate-950 outline-none transition focus:border-emerald-400/40 focus:ring-1 focus:ring-emerald-400/40 dark:border-white/10 dark:bg-white/5 dark:text-white"
                    />
                </div>
                <div className="app-scrollbar max-h-72 overflow-y-auto p-2">
                    {filteredOptions.length ? (
                        filteredOptions.map((option) => {
                            const checked = selectedValues.includes(option.value);

                            return (
                                <button
                                    key={option.value}
                                    type="button"
                                    disabled={option.disabled}
                                    onClick={() => toggleOption(option.value)}
                                    className={cn(
                                        "flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-white/5",
                                        checked
                                            ? "bg-emerald-500/8 text-emerald-700 dark:text-emerald-200"
                                            : "text-slate-700 dark:text-slate-200",
                                    )}
                                >
                                    <Checkbox
                                        checked={checked}
                                        onCheckedChange={() =>
                                            toggleOption(option.value)
                                        }
                                        onClick={(event) =>
                                            event.stopPropagation()
                                        }
                                    />
                                    <span className="flex-1 min-w-0 truncate">
                                        {option.label}
                                    </span>
                                    {checked ? (
                                        <Check className="h-4 w-4 text-emerald-500" />
                                    ) : null}
                                </button>
                            );
                        })
                    ) : (
                        <div className="px-3 py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                            {emptyMessage}
                        </div>
                    )}
                </div>
            </PopoverContent>
        </Popover>
    );
}
