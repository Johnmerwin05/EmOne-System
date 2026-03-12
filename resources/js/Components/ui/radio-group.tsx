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
                    ? "border-emerald-400/40 bg-emerald-400/10 text-white ring-1 ring-emerald-400/20"
                    : "border-white/10 bg-white/5 text-slate-300 hover:border-white/20 hover:bg-white/10 hover:text-white",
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
                className="mt-1 h-4 w-4 border-white/20 bg-slate-950/80 text-emerald-400 focus:ring-emerald-400"
            />
            <div className="min-w-0 flex-1">{children}</div>
        </label>
    );
}
