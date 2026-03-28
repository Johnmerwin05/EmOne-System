// @ts-nocheck
import * as React from "react";

import { cn } from "@/lib/utils";

const RadioGroupContext = React.createContext({
    value: undefined,
    onValueChange: (_value) => undefined,
    name: undefined,
});

export function RadioGroup({ value, onValueChange, name, className, children }) {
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
        <label
            htmlFor={id}
            className={cn(
                "flex cursor-pointer items-start gap-3 rounded-2xl border px-4 py-3 text-sm transition",
                checked
                    ? "border-emerald-400/40 bg-emerald-400/10 text-slate-950 ring-1 ring-emerald-400/20 dark:text-white"
                    : "border-slate-200/70 bg-white/80 text-slate-700 hover:border-slate-300 hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:border-white/20 dark:hover:bg-white/10 dark:hover:text-white",
                className,
            )}
        >
            <input
                id={id}
                type="radio"
                name={context.name}
                value={value}
                checked={checked}
                onChange={() => context.onValueChange(value)}
                className="mt-1 h-4 w-4 border-slate-300 bg-white text-emerald-500 focus:ring-emerald-400 dark:border-white/20 dark:bg-slate-950/80 dark:text-emerald-400"
            />
            <div className="min-w-0 flex-1">{children}</div>
        </label>
    );
}
