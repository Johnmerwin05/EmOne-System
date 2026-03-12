import { router, usePage } from "@inertiajs/react";
import { Clock3, LoaderCircle, LogIn, LogOut } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Badge } from "@/Components/ui/badge";
import { Button } from "@/Components/ui/button";
import { useSystemSettings } from "@/hooks/use-system-settings";
import { clockIn, clockOut } from "@/services/clock";
import { toast } from "@/Components/ui/sonner";
import { formatDateTime, formatDate } from "@/lib/utils";

export function HeaderClockWidget() {
    const { props } = usePage<any>();
    const systemSettings = useSystemSettings();
    const initialClock = props.clockWidget;
    const [busy, setBusy] = useState(false);
    const [clock, setClock] = useState(initialClock);

    useEffect(() => {
        setClock(initialClock);
    }, [initialClock]);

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

    const actionLabel = clock?.can_clock_out
        ? "Clock out"
        : clock?.has_completed_attendance_today
          ? "Completed today"
          : "Clock in";
    const disabled = busy || (!clock?.can_clock_in && !clock?.can_clock_out);

    const handleAction = async () => {
        if (!clock?.can_clock_in && !clock?.can_clock_out) {
            return;
        }

        try {
            setBusy(true);
            const response = clock?.can_clock_out
                ? await clockOut()
                : await clockIn();
            setClock(response.data);
            toast.success(response.message, {
                description: response.data.status_message,
            });
            router.reload({
                only: ["activity", "clockWidget", "systemSettings"],
            });
        } catch (error: any) {
            const description =
                error?.response?.data?.message ||
                "Unable to update your attendance status.";
            toast.error("Clock action failed", { description });
        } finally {
            setBusy(false);
        }
    };

    if (!clock) {
        return null;
    }

    return (
        <div className="ml-auto flex min-w-[280px] max-w-full items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-3 py-2 shadow-xl backdrop-blur-xl">
            <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                    <Clock3 className="w-4 h-4 text-emerald-300" />
                    <Badge variant={tone as any}>{clock.status_label}</Badge>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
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
                          : "h-10 rounded-2xl bg-slate-600 text-slate-200 hover:bg-slate-600"
                }
            >
                {busy ? (
                    <LoaderCircle className="w-4 h-4 animate-spin" />
                ) : clock.can_clock_out ? (
                    <LogOut className="w-4 h-4" />
                ) : (
                    <LogIn className="w-4 h-4" />
                )}
                {actionLabel}
            </Button>
        </div>
    );
}
