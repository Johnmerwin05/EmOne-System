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
                overlayClassName="bg-slate-950/55 backdrop-blur-md"
                className={cn(
                    "max-w-[calc(100%-1.5rem)] overflow-hidden rounded-[28px] border border-white/10 bg-slate-950/95 p-0 text-white shadow-2xl shadow-black/40 sm:max-w-xl",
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

                <DialogHeader className="relative gap-3 px-6 pt-6 pb-5 text-left border-b border-white/10 sm:px-7">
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
                            <DialogTitle className="text-xl font-semibold tracking-tight text-white">
                                {title}
                            </DialogTitle>
                            <DialogDescription className="max-w-xl text-sm leading-6 text-slate-300">
                                {description}
                            </DialogDescription>
                        </div>
                    </div>
                </DialogHeader>

                <DialogFooter className="px-6 py-4 border-white/10 bg-slate-950/80 sm:px-7">
                    <Button
                        type="button"
                        variant="ghost"
                        onClick={() => onOpenChange(false)}
                        disabled={loading}
                        className="px-5 border h-11 rounded-2xl border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 hover:text-white"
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
