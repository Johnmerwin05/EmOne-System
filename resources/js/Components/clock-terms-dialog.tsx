import { ShieldCheck, FileText, LoaderCircle } from "lucide-react";
import { useEffect, useId, useState } from "react";

import { Button } from "@/Components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/Components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/Components/ui/radio-group";
import { cn } from "@/lib/utils";

interface ClockTermsDialogProps {
    open: boolean;
    mode: "clock-in" | "clock-out";
    busy?: boolean;
    onOpenChange: (open: boolean) => void;
    onContinue: () => void;
}

const termsByMode = {
    "clock-in": {
        title: "Confirm Clock-in",
        buttonLabel: "Continue to Clock in",
        summary:
            "You are about to start your attendance session using the server time recorded by the system.",
    },
    "clock-out": {
        title: "Confirm Clock-out",
        buttonLabel: "Continue to Clock out",
        summary:
            "You are about to end your attendance session using the server time recorded by the system.",
    },
};

const commonTerms = [
    "Attendance timestamps are generated from the server and cannot be edited manually.",
    "Submitting this action confirms that you are personally performing this clock event.",
    "Inaccurate or unauthorized attendance submissions may be subject to company review.",
];

export function ClockTermsDialog({
    open,
    mode,
    busy = false,
    onOpenChange,
    onContinue,
}: ClockTermsDialogProps) {
    const [accepted, setAccepted] = useState("");
    const acceptId = useId();
    const content = termsByMode[mode];

    useEffect(() => {
        if (!open) {
            setAccepted("");
        }
    }, [open]);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent
                showCloseButton={!busy}
                overlayClassName="bg-slate-950/35 backdrop-blur-md dark:bg-slate-950/55"
                className={cn(
                    "overflow-hidden border border-slate-200/70 bg-white/95 p-0 text-slate-950 shadow-2xl shadow-slate-300/40 dark:border-white/10 dark:bg-slate-950/95 dark:text-white dark:shadow-black/40",
                    "max-w-[calc(100%-1.5rem)] rounded-[28px] sm:max-w-2xl",
                )}
            >
                <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-br from-emerald-400/18 via-sky-400/10 to-transparent" />

                <DialogHeader className="relative gap-3 border-b border-slate-200/70 px-6 pb-5 pt-6 text-left sm:px-7 dark:border-white/10">
                    <div className="flex items-start gap-4">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-300/20 bg-emerald-400/10 text-emerald-600 dark:text-emerald-300">
                            <ShieldCheck className="h-6 w-6" />
                        </div>
                        <div className="min-w-0 space-y-2">
                            <DialogTitle className="text-xl font-semibold tracking-tight text-slate-950 dark:text-white">
                                {content.title}
                            </DialogTitle>
                            <DialogDescription className="max-w-xl text-sm leading-6 text-slate-600 dark:text-slate-300">
                                {content.summary}
                            </DialogDescription>
                        </div>
                    </div>
                </DialogHeader>

                <div className="relative space-y-5 px-6 py-6 sm:px-7">
                    <div className="rounded-3xl border border-slate-200/70 bg-slate-50/90 p-5 dark:border-white/10 dark:bg-white/[0.04]">
                        <div className="flex items-center gap-2 text-sm font-medium uppercase tracking-[0.22em] text-slate-600 dark:text-slate-300">
                            <FileText className="h-4 w-4 text-sky-600 dark:text-sky-300" />
                            Terms and Conditions
                        </div>
                        <ul className="mt-4 space-y-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
                            {commonTerms.map((term) => (
                                <li
                                    key={term}
                                    className="flex items-start gap-3"
                                >
                                    <span className="mt-2 h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-300" />
                                    <span>{term}</span>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <RadioGroup
                        name="clock-terms-confirmation"
                        value={accepted}
                        onValueChange={setAccepted}
                        className="gap-0"
                    >
                        <RadioGroupItem
                            id={acceptId}
                            value="accepted"
                            className="rounded-3xl border-slate-200/70 bg-slate-50/90 px-4 py-4 dark:border-white/10 dark:bg-slate-900/70"
                        >
                            <div className="space-y-1">
                                <p className="font-medium text-slate-950 dark:text-white">
                                    I Accept
                                </p>
                                <p className="text-sm leading-6 text-slate-600 dark:text-slate-400">
                                    I have read and agree to the Terms and
                                    Conditions for this attendance action.
                                </p>
                            </div>
                        </RadioGroupItem>
                    </RadioGroup>
                </div>

                <DialogFooter className="border-t border-slate-200/70 bg-slate-50/90 px-6 py-4 sm:px-7 dark:border-white/10 dark:bg-slate-950/80">
                    <Button
                        type="button"
                        variant="ghost"
                        onClick={() => onOpenChange(false)}
                        disabled={busy}
                        className="h-11 rounded-2xl border border-slate-200/70 bg-white/80 px-5 text-slate-700 hover:bg-white hover:text-slate-950 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white"
                    >
                        Cancel
                    </Button>
                    <Button
                        type="button"
                        onClick={onContinue}
                        disabled={busy || accepted !== "accepted"}
                        className={cn(
                            "h-11 rounded-2xl px-5 text-white",
                            mode === "clock-out"
                                ? "bg-rose-500 hover:bg-rose-400 disabled:bg-rose-500/50"
                                : "bg-emerald-500 hover:bg-emerald-400 disabled:bg-emerald-500/50",
                        )}
                    >
                        {busy ? (
                            <LoaderCircle className="h-4 w-4 animate-spin" />
                        ) : null}
                        {content.buttonLabel}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
