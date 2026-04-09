import { useEffect, useMemo, useState } from "react";
import { Clock3, LoaderCircle, LogIn, LogOut } from "lucide-react";
import { useCallback } from "react";

import { ClockPhotoCaptureDialog } from "@/Components/clock-photo-capture-dialog";
import { ClockTermsDialog } from "@/Components/clock-terms-dialog";
import { Badge } from "@/Components/ui/badge";
import { Button } from "@/Components/ui/button";
import { useSystemSettings } from "@/hooks/use-system-settings";
import { useUserRealtime } from "@/lib/realtime";
import { getErrorMessage, toast } from "@/lib/toast";
import { clockIn, clockOut, type ClockWidgetState } from "@/services/clock";
import { formatDateTime, formatDate } from "@/lib/utils";

export function ClockAttendanceWidget({ initialClock }: { initialClock?: ClockWidgetState | null }) {
    const systemSettings = useSystemSettings();
    const [busy, setBusy] = useState(false);
    const [clock, setClock] = useState(initialClock);
    const [termsOpen, setTermsOpen] = useState(false);
    const [captureOpen, setCaptureOpen] = useState(false);

    useEffect(() => {
        setClock(initialClock);
    }, [initialClock]);

    useUserRealtime(
        useCallback((event) => {
            if (event.type === "dashboard.activity.updated") {
                setClock(event.payload.activity?.clock);
            }
        }, []),
        true,
    );

    const displayTimezone = systemSettings?.timezone ?? clock?.timezone;

    const tone = useMemo(() => {
        if (clock?.is_clocked_in) {
            return "success";
        }

        if (clock?.has_completed_attendance_today) {
            return "warning";
        }

        return "secondary";
    }, [clock?.has_completed_attendance_today, clock?.is_clocked_in]);

    const actionLabel = useMemo(
        () =>
            clock?.can_clock_out
                ? "Clock out"
                : clock?.has_completed_attendance_today
                  ? "Completed today"
                  : "Clock in",
        [clock?.can_clock_out, clock?.has_completed_attendance_today],
    );
    const disabled = useMemo(() => busy || (!clock?.can_clock_in && !clock?.can_clock_out), [busy, clock?.can_clock_in, clock?.can_clock_out]);
    const actionMode = useMemo(() => (clock?.can_clock_out ? "clock-out" : "clock-in"), [clock?.can_clock_out]);

    const handleAction = useCallback(() => {
        if (!clock?.can_clock_in && !clock?.can_clock_out) {
            return;
        }

        setTermsOpen(true);
    }, [clock?.can_clock_in, clock?.can_clock_out]);

    const handleConfirmedAction = useCallback(() => {
        if (!clock?.can_clock_in && !clock?.can_clock_out) {
            return;
        }

        setTermsOpen(false);
        setCaptureOpen(true);
    }, [clock?.can_clock_in, clock?.can_clock_out]);

    const handleCapturedAction = useCallback(async (photo: File) => {
        if (!clock?.can_clock_in && !clock?.can_clock_out) {
            return;
        }

        try {
            setBusy(true);
            const response = await toast.promise<{ message: string; warning?: string | null; data: ClockWidgetState }>(
                clock?.can_clock_out ? clockOut(photo) : clockIn(photo),
                {
                    loading: {
                        title: clock?.can_clock_out
                            ? "Clocking out"
                            : "Clocking in",
                        description: "Recording your attendance using server time.",
                    },
                    success: (result) => ({
                        title: result.message,
                        description: result.data.status_message,
                    }),
                    error: (error) => ({
                        title: "Clock action failed",
                        description: getErrorMessage(
                            error,
                            "Unable to update your attendance status.",
                        ),
                    }),
                },
            );
            setClock(response.data);
            if (response.warning) {
                toast.warning("Attendance warning", {
                    description: response.warning,
                });
            }
            setCaptureOpen(false);
        } catch {
        } finally {
            setBusy(false);
        }
    }, [clock?.can_clock_in, clock?.can_clock_out]);

    if (!clock) {
        return null;
    }

    return (
        <>
            <div className="flex min-w-[280px] max-w-full items-center gap-3 rounded-2xl border border-slate-200/70 bg-white/85 px-3 py-2 shadow-xl backdrop-blur-xl dark:border-white/10 dark:bg-white/5">
                <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                        <Clock3 className="h-4 w-4 text-emerald-600 dark:text-emerald-300" />
                        <Badge variant={tone as any}>{clock.status_label}</Badge>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                        <span>Zone: {displayTimezone}</span>
                        <span>
                            Day: {formatDate(clock?.server_time, displayTimezone)}
                        </span>
                        <span>
                            In:{" "}
                            {formatDateTime(clock.last_clock_in, displayTimezone)}
                        </span>
                        <span>
                            Out:{" "}
                            {formatDateTime(clock.last_clock_out, displayTimezone)}
                        </span>
                    </div>
                </div>
                <Button
                    type="button"
                    onClick={handleAction}
                    disabled={disabled}
                    className={
                        clock.can_clock_out
                            ? "h-10 rounded-2xl bg-rose-500 text-white hover:bg-rose-400 disabled:bg-rose-500/60"
                            : clock.can_clock_in
                              ? "h-10 rounded-2xl bg-emerald-500 text-white hover:bg-emerald-400"
                              : "h-10 rounded-2xl bg-slate-600 text-white hover:bg-slate-600 dark:bg-slate-600 dark:text-white dark:hover:bg-slate-600"
                    }
                >
                    {busy ? (
                        <LoaderCircle className="h-4 w-4 animate-spin" />
                    ) : clock.can_clock_out ? (
                        <LogOut className="h-4 w-4" />
                    ) : (
                        <LogIn className="h-4 w-4" />
                    )}
                    {actionLabel}
                </Button>
            </div>

            <ClockTermsDialog
                open={termsOpen}
                mode={actionMode}
                busy={busy}
                onOpenChange={setTermsOpen}
                onContinue={handleConfirmedAction}
            />

            <ClockPhotoCaptureDialog
                open={captureOpen}
                mode={actionMode}
                busy={busy}
                onOpenChange={setCaptureOpen}
                onSubmit={handleCapturedAction}
            />
        </>
    );
}

export { ClockAttendanceWidget as HeaderClockWidget };
