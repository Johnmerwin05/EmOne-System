// @ts-nocheck
import * as React from "react";

import { cn } from "@/lib/utils";

const RadioGroupContext = React.createContext({
    value: undefined,
    onValueChange: (_value) => undefined,
    name: undefined,
});

function getRadioItemClasses(checked, className) {
    return cn(
        "flex cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 text-sm transition",
        checked
            ? "border-emerald-400/40 bg-emerald-400/10 text-slate-950 ring-1 ring-emerald-400/20 dark:text-white"
            : "border-slate-200/70 bg-white/80 text-slate-700 hover:border-slate-300 hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:border-white/20 dark:hover:bg-white/10 dark:hover:text-white",
        className,
    );
}

function RadioControl({ checked }) {
    return (
        <span
            className={cn(
                "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border shadow-sm transition",
                checked
                    ? "border-emerald-500 bg-emerald-500 dark:border-emerald-400 dark:bg-emerald-400/10"
                    : "border-slate-300 bg-white dark:border-white/20 dark:bg-slate-950/80",
            )}
        >
            <span
                className={cn(
                    "h-1.5 w-1.5 rounded-full bg-emerald-50 transition dark:bg-emerald-50",
                    checked ? "opacity-100" : "opacity-0",
                )}
            />
        </span>
    );
}

export function RadioGroup({
    value,
    onValueChange,
    name,
    className,
    children,
}) {
    return (
        <RadioGroupContext.Provider value={{ value, onValueChange, name }}>
            <div className={cn("grid gap-3", className)}>{children}</div>
        </RadioGroupContext.Provider>
    );
}

export function RadioGroupItem({ value, id, className, children }) {
    const context = React.useContext(RadioGroupContext);
    const checked = context.value === value;

    return (
        <label htmlFor={id} className={getRadioItemClasses(checked, className)}>
            <input
                id={id}
                type="radio"
                name={context.name}
                value={value}
                checked={checked}
                onChange={() => context.onValueChange(value)}
                className={cn(
                    "mt-1 h-4 w-4 border border-slate-300 bg-white text-emerald-500 shadow-sm transition focus:ring-2 focus:ring-emerald-400/40 focus:ring-offset-0",
                    "dark:border-white/20 dark:bg-slate-950/80 dark:text-emerald-400 dark:focus:ring-emerald-400/40",
                    checked &&
                        "border-emerald-500 bg-emerald-50 dark:border-emerald-400 dark:bg-emerald-400/10",
                )}
            />
            <div className="flex-1 min-w-0">{children}</div>
        </label>
    );
}

export function RadioItem({
    checked = false,
    className,
    children,
    onSelect,
    selectionRole = "radio",
    ...props
}) {
    return (
        <button
            type="button"
            role={selectionRole}
            aria-checked={checked}
            onClick={onSelect}
            className={getRadioItemClasses(checked, className)}
            {...props}
        >
            <RadioControl checked={checked} />
            <div className="flex-1 min-w-0 text-left">{children}</div>
        </button>
    );
}
