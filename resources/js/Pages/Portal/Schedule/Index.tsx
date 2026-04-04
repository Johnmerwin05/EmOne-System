// @ts-nocheck
import { Head } from "@inertiajs/react";
import { LoaderCircle, RefreshCcw } from "lucide-react";
import { useEffect, useState } from "react";

import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/Components/ui/card";
import { useDataMutationRefresh } from "@/lib/data-sync";
import { YearCalendarGrid } from "@/Components/year-calendar-grid";
import { PortalLeaveWorkspaceShell } from "@/Pages/Portal/LeaveRequest/shared";
import { fetchPortalSchedule } from "@/services/calendar-management";

const secondaryButton =
    "h-11 rounded-2xl border border-slate-200/70 bg-white px-4 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10";

export default function PortalScheduleIndex({ initialYear }) {
    const [year, setYear] = useState(initialYear);
    const [payload, setPayload] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        void loadSchedule(year);
    }, [year]);

    async function loadSchedule(targetYear) {
        try {
            setLoading(true);
            setError("");
            const response = await fetchPortalSchedule(targetYear);
            setPayload(response.data);
        } catch {
            setError("Unable to load your yearly schedule right now.");
        } finally {
            setLoading(false);
        }
    }

    useDataMutationRefresh(["portal-schedule", "work-calendar"], () => {
        void loadSchedule(year);
    });

    return (
        <PortalLeaveWorkspaceShell
            title="Schedule"
            description="View the company calendar, official holidays, and your assigned work schedule across the full year."
            breadcrumb={["Portal", "Schedule"]}
        >
            <Head title="Schedule" />

            <Card>
                <CardHeader className="pb-4">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                        <div>
                            <CardDescription>Year selector</CardDescription>
                            <CardTitle>Annual schedule overview</CardTitle>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setYear((value) => value - 1)}
                                className={secondaryButton}
                            >
                                Previous
                            </button>
                            <input
                                value={year}
                                onChange={(event) =>
                                    setYear(Number(event.target.value) || year)
                                }
                                className="px-3 text-sm font-medium text-center border outline-none h-11 w-28 rounded-2xl border-slate-200/70 bg-white/80 text-slate-950 dark:border-white/10 dark:bg-white/5 dark:text-white"
                            />
                            <button
                                type="button"
                                onClick={() => setYear((value) => value + 1)}
                                className={secondaryButton}
                            >
                                Next
                            </button>
                            <button
                                type="button"
                                onClick={() => void loadSchedule(year)}
                                className={secondaryButton}
                            >
                                <RefreshCcw className="inline w-4 h-4 mr-2" />
                                Refresh
                            </button>
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="space-y-4">
                    {error ? (
                        <div className="px-4 py-3 text-sm border rounded-2xl border-rose-300/30 bg-rose-500/10 text-rose-700 dark:border-rose-400/20 dark:text-rose-200">
                            {error}
                        </div>
                    ) : null}
                    <div className="p-4 text-sm border rounded-2xl border-emerald-300/30 bg-emerald-500/10 text-emerald-800 dark:border-emerald-400/20 dark:text-emerald-100">
                        Attendance is only allowed on days where you have a
                        valid assigned work schedule and the company calendar
                        marks the day as working.
                    </div>
                </CardContent>
            </Card>

            <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                {[
                    {
                        label: "Assigned days",
                        value: payload?.summary.assigned_days ?? 0,
                    },
                    {
                        label: "Company working days",
                        value: payload?.summary.company_working_days ?? 0,
                    },
                    {
                        label: "Official holidays",
                        value: payload?.summary.holiday_days ?? 0,
                    },
                    {
                        label: "Employee code",
                        value: payload?.employee?.employee_code ?? "N/A",
                    },
                ].map((item) => (
                    <Card key={item.label}>
                        <CardHeader className="pb-3">
                            <CardDescription>{item.label}</CardDescription>
                            <CardTitle className="text-2xl">
                                {item.value}
                            </CardTitle>
                        </CardHeader>
                    </Card>
                ))}
            </section>

            <section className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
                <Card className="flex h-full max-h-[980px] flex-col">
                    <CardHeader>
                        <CardDescription>Schedule profile</CardDescription>
                        <CardTitle>
                            {payload?.employee?.full_name ?? "Current user"}
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="flex flex-col flex-1 space-y-4 overflow-hidden">
                        <div className="p-4 border rounded-2xl border-slate-200/70 bg-white/80 dark:border-white/10 dark:bg-white/5">
                            <div className="flex items-center justify-between gap-3">
                                <span className="text-sm text-slate-600 dark:text-slate-400">
                                    Department
                                </span>
                                <span className="text-sm font-medium text-slate-950 dark:text-white">
                                    {payload?.employee?.department ?? "N/A"}
                                </span>
                            </div>
                            <div className="flex items-center justify-between gap-3 mt-3">
                                <span className="text-sm text-slate-600 dark:text-slate-400">
                                    Section
                                </span>
                                <span className="text-sm font-medium text-slate-950 dark:text-white">
                                    {payload?.employee?.section ?? "N/A"}
                                </span>
                            </div>
                            <div className="flex items-center justify-between gap-3 mt-3">
                                <span className="text-sm text-slate-600 dark:text-slate-400">
                                    Position
                                </span>
                                <span className="text-sm font-medium text-slate-950 dark:text-white">
                                    {payload?.employee?.position ?? "N/A"}
                                </span>
                            </div>
                        </div>
                        <div className="p-4 text-sm border rounded-2xl border-sky-300/30 bg-sky-500/10 text-sky-800 dark:border-sky-400/20 dark:text-sky-100">
                            Schedule names and shift times appear directly
                            inside the yearly calendar cells for quick
                            day-by-day viewing.
                        </div>
                        <div className="flex-1 pr-1 overflow-y-auto">
                            {loading ? (
                                <div className="rounded-3xl border border-dashed border-slate-200/70 bg-slate-50/80 px-4 py-10 text-center text-sm text-slate-500 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400">
                                    <LoaderCircle className="inline w-4 h-4 mr-2 animate-spin" />
                                    Loading assignments...
                                </div>
                            ) : payload?.assignments?.length ? (
                                <div className="space-y-4">
                                    {payload.assignments.map((assignment) => (
                                        <div
                                            key={assignment.id}
                                            className="p-4 border rounded-2xl border-slate-200/70 bg-white/80 dark:border-white/10 dark:bg-white/5"
                                        >
                                            <p className="text-sm font-semibold text-slate-950 dark:text-white">
                                                {assignment.schedule.name}
                                            </p>
                                            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                                                {assignment.schedule.time_in} -{" "}
                                                {assignment.schedule.time_out}
                                            </p>
                                            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                                {assignment.start_date} to{" "}
                                                {assignment.end_date}
                                            </p>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="rounded-3xl border border-dashed border-slate-200/70 bg-slate-50/80 px-4 py-10 text-center text-sm text-slate-500 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400">
                                    No schedules have been assigned for this
                                    year yet.
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardDescription>Yearly calendar</CardDescription>
                        <CardTitle>Your official work calendar</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {loading || !payload ? (
                            <div className="rounded-3xl border border-dashed border-slate-200/70 bg-slate-50/80 px-4 py-16 text-center text-sm text-slate-500 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400">
                                <LoaderCircle className="inline w-4 h-4 mr-2 animate-spin" />
                                Loading calendar...
                            </div>
                        ) : (
                            <YearCalendarGrid days={payload.calendar.days} />
                        )}
                    </CardContent>
                </Card>
            </section>
        </PortalLeaveWorkspaceShell>
    );
}
