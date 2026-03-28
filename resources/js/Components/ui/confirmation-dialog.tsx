import type { LucideIcon } from "lucide-react";
import { LoaderCircle, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/Components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/Components/ui/dialog";
import { cn } from "@/lib/utils";

interface ConfirmationDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    description: ReactNode;
    confirmText?: string;
    cancelText?: string;
    onConfirm: () => void;
    loading?: boolean;
    confirmDisabled?: boolean;
    icon?: LucideIcon;
    tone?: "default" | "destructive";
}

export function ConfirmationDialog({
    open,
    onOpenChange,
    title,
    description,
    confirmText = "Continue",
    cancelText = "Cancel",
    onConfirm,
    loading = false,
    confirmDisabled = false,
    icon: Icon = TriangleAlert,
    tone = "default",
}: ConfirmationDialogProps) {
    const isDestructive = tone === "destructive";

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent
                showCloseButton={!loading}
                overlayClassName="bg-slate-950/35 backdrop-blur-md dark:bg-slate-950/55"
                className={cn(
                    "max-w-[calc(100%-1.5rem)] overflow-hidden rounded-[28px] border border-slate-200/70 bg-white/95 p-0 text-slate-950 shadow-2xl shadow-slate-300/40 sm:max-w-xl dark:border-white/10 dark:bg-slate-950/95 dark:text-white dark:shadow-black/40",
                )}
            >
                <div
                    className={cn(
                        "absolute inset-x-0 top-0 h-24 bg-gradient-to-br",
                        isDestructive
                            ? "from-rose-400/18 via-amber-300/10 to-transparent"
                            : "from-emerald-400/18 via-sky-400/10 to-transparent",
                    )}
                />

                <DialogHeader className="relative gap-3 border-b border-slate-200/70 px-6 pt-6 pb-5 text-left sm:px-7 dark:border-white/10">
                    <div className="flex items-start gap-4">
                        <div
                            className={cn(
                                "flex h-12 w-12 items-center justify-center rounded-2xl border",
                                isDestructive
                                    ? "border-rose-300/20 bg-rose-400/10 text-rose-300"
                                    : "border-emerald-300/20 bg-emerald-400/10 text-emerald-300",
                            )}
                        >
                            <Icon className="w-6 h-6" />
                        </div>
                        <div className="min-w-0 space-y-2">
                            <DialogTitle className="text-xl font-semibold tracking-tight text-slate-950 dark:text-white">
                                {title}
                            </DialogTitle>
                            <DialogDescription className="max-w-xl text-sm leading-6 text-slate-600 dark:text-slate-300">
                                {description}
                            </DialogDescription>
                        </div>
                    </div>
                </DialogHeader>

                <DialogFooter className="border-slate-200/70 bg-slate-50/90 px-6 py-4 sm:px-7 dark:border-white/10 dark:bg-slate-950/80">
                    <Button
                        type="button"
                        variant="ghost"
                        onClick={() => onOpenChange(false)}
                        disabled={loading}
                        className="h-11 rounded-2xl border border-slate-200/70 bg-white/80 px-5 text-slate-700 hover:bg-white hover:text-slate-950 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white"
                    >
                        {cancelText}
                    </Button>
                    <Button
                        type="button"
                        onClick={onConfirm}
                        disabled={loading || confirmDisabled}
                        className={cn(
                            "h-11 rounded-2xl px-5 text-white",
                            isDestructive
                                ? "bg-rose-500 hover:bg-rose-400 disabled:bg-rose-500/50"
                                : "bg-emerald-500 hover:bg-emerald-400 disabled:bg-emerald-500/50",
                        )}
                    >
                        {loading ? (
                            <LoaderCircle className="w-4 h-4 animate-spin" />
                        ) : null}
                        {confirmText}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
