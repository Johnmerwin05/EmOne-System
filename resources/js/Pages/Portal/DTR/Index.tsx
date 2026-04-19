// @ts-nocheck
import { Head } from "@inertiajs/react";
import { Activity, CalendarDays, Clock3, ShieldCheck } from "lucide-react";
import { useCallback, useState } from "react";

import { ClockAttendanceWidget } from "@/Components/header-clock-widget";
import { AttendancePhotoThumbnail } from "@/Components/attendance-photo-thumbnail";
import { GeneratedDtrReportsPanel } from "@/Components/generated-dtr-reports-panel";
import { Badge } from "@/Components/ui/badge";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/Components/ui/card";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/Components/ui/table";
import { useUserRealtime } from "@/lib/realtime";
import { formatDateTime, formatMinutes } from "@/lib/utils";
import { PortalLeaveWorkspaceShell } from "@/Pages/Portal/LeaveRequest/shared";
import { fetchPortalAttendanceReports } from "@/services/attendance-management";

function statusTone(status?: string) {
    switch (status) {
        case "active":
        case "completed":
            return "success";
        case "probation":
            return "warning";
        case "inactive":
        case "clocked out":
            return "secondary";
        default:
            return "default";
    }
}

export default function PortalDtrIndex({
    activity,
    generatedReports,
    selectedReportId,
}) {
    const [liveActivity, setLiveActivity] = useState(activity);
    const [reports, setReports] = useState(generatedReports ?? []);
    const employee = liveActivity?.employee;
    const clock = liveActivity?.clock;
    const metrics = liveActivity?.metrics;
    const attendanceLogs = liveActivity?.attendance_logs ?? [];
    const displayTimezone = clock?.timezone ?? "UTC";

    useUserRealtime(
        useCallback((event) => {
            if (event.type === "dashboard.activity.updated") {
                setLiveActivity(event.payload.activity);
            }
        }, []),
        true,
    );

    useUserRealtime(
        useCallback((event) => {
            if (event.type !== "portal.attendance.reports.changed") {
                return;
            }

            void fetchPortalAttendanceReports({ limit: 8 })
                .then((response) => {
                    setReports(response.data);
                })
                .catch(() => {});
        }, []),
        true,
    );

    const summaryCards = [
        {
            title: "Sick Leave",
            value: employee
                ? `${employee.sick_leave_balance.toFixed(2)} days`
                : "N/A",
            description: "Current SL balance",
            icon: ShieldCheck,
        },
        {
            title: "Vacation Leave",
            value: employee
                ? `${employee.vacation_leave_balance.toFixed(2)} days`
                : "N/A",
            description: "Current VL balance",
            icon: CalendarDays,
        },
        {
            title: "Worked This Week",
            value: formatMinutes(metrics?.week_worked_minutes),
            description: "Server-based attendance total",
            icon: Clock3,
        },
        {
            title: "Attendance Days",
            value: `${metrics?.month_attendance_days ?? 0}`,
            description: "Clock events this month",
            icon: Activity,
        },
    ];

    return (
        <PortalLeaveWorkspaceShell
            title="Attendance"
            description="Review your attendance, manage today’s clock action, and monitor recent activity in one place."
            breadcrumb={["Portal", "Attendance"]}
        >
            <Head title="Attendance" />

            <Card>
                <CardHeader className="pb-4">
                    <CardDescription>Attendance action</CardDescription>
                    <CardTitle>Clock-in / Clock-out</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <ClockAttendanceWidget initialClock={clock} />
                    <div className="p-4 text-sm border rounded-2xl border-emerald-400/20 bg-emerald-500/10 text-emerald-800 dark:text-emerald-100">
                        Time records use a server-side timestamp and the active
                        system timezone to prevent manual manipulation.
                    </div>
                </CardContent>
            </Card>

            <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                {summaryCards.map((item) => {
                    const Icon = item.icon;

                    return (
                        <Card key={item.title}>
                            <CardHeader className="pb-3">
                                <div className="flex items-center justify-between gap-3">
                                    <CardDescription>
                                        {item.title}
                                    </CardDescription>
                                    <div className="p-2 border rounded-2xl border-slate-200/70 bg-white/80 text-emerald-600 dark:border-white/10 dark:bg-white/10 dark:text-emerald-300">
                                        <Icon className="w-4 h-4" />
                                    </div>
                                </div>
                                <CardTitle className="text-2xl">
                                    {item.value}
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <p className="text-sm text-slate-600 dark:text-slate-400">
                                    {item.description}
                                </p>
                            </CardContent>
                        </Card>
                    );
                })}
            </section>

            <section className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
                <Card>
                    <CardHeader>
                        <CardDescription>Employee snapshot</CardDescription>
                        <CardTitle>
                            {employee?.full_name ??
                                activity?.user?.name ??
                                "Current User"}
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="grid gap-4 md:grid-cols-2">
                        <div className="p-4 border rounded-2xl border-slate-200/70 bg-white/80 dark:border-white/10 dark:bg-slate-950/40">
                            <p className="text-xs uppercase tracking-[0.24em] text-slate-500">
                                Profile
                            </p>
                            <div className="mt-4 space-y-3 text-sm text-slate-700 dark:text-slate-300">
                                <div className="flex items-center justify-between gap-3">
                                    <span>Employee ID</span>
                                    <span className="font-medium text-slate-950 dark:text-white">
                                        {employee?.employee_code ?? "-"}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between gap-3">
                                    <span>Department</span>
                                    <span className="font-medium text-slate-950 dark:text-white">
                                        {employee?.department ?? "-"}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between gap-3">
                                    <span>Section</span>
                                    <span className="font-medium text-slate-950 dark:text-white">
                                        {employee?.section ?? "-"}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between gap-3">
                                    <span>Position</span>
                                    <span className="font-medium text-slate-950 dark:text-white">
                                        {employee?.position ?? "-"}
                                    </span>
                                </div>
                            </div>
                        </div>
                        <div className="p-4 border rounded-2xl border-slate-200/70 bg-white/80 dark:border-white/10 dark:bg-slate-950/40">
                            <p className="text-xs uppercase tracking-[0.24em] text-slate-500">
                                Activity
                            </p>
                            <div className="mt-4 space-y-3 text-sm text-slate-700 dark:text-slate-300">
                                <div className="flex items-center justify-between gap-3">
                                    <span>Status</span>
                                    <Badge
                                        variant={
                                            statusTone(
                                                employee?.employment_status,
                                            ) as any
                                        }
                                    >
                                        {employee?.employment_status ?? "N/A"}
                                    </Badge>
                                </div>
                                <div className="flex items-center justify-between gap-3">
                                    <span>Timezone</span>
                                    <span className="font-medium text-slate-950 dark:text-white">
                                        {displayTimezone}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between gap-3">
                                    <span>Last clock in</span>
                                    <span className="font-medium text-slate-950 dark:text-white">
                                        {formatDateTime(
                                            clock?.last_clock_in,
                                            displayTimezone,
                                        )}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between gap-3">
                                    <span>Last clock out</span>
                                    <span className="font-medium text-slate-950 dark:text-white">
                                        {formatDateTime(
                                            clock?.last_clock_out,
                                            displayTimezone,
                                        )}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardDescription>
                            Live attendance status
                        </CardDescription>
                        <CardTitle>Today’s attendance</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="flex items-center justify-between gap-3 p-4 border rounded-2xl border-slate-200/70 bg-white/80 dark:border-white/10 dark:bg-slate-950/40">
                            <div>
                                <p className="text-sm font-medium text-slate-950 dark:text-white">
                                    Current status
                                </p>
                                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                                    {clock?.status_message}
                                </p>
                            </div>
                            <Badge
                                variant={
                                    clock?.is_clocked_in
                                        ? "success"
                                        : "secondary"
                                }
                            >
                                {clock?.status_label}
                            </Badge>
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="p-4 border rounded-2xl border-slate-200/70 bg-white/80 dark:border-white/10 dark:bg-slate-950/40">
                                <p className="text-xs uppercase tracking-[0.24em] text-slate-500">
                                    Server time
                                </p>
                                <p className="mt-2 text-sm font-medium text-slate-950 dark:text-white">
                                    {formatDateTime(
                                        clock?.server_time,
                                        displayTimezone,
                                    )}
                                </p>
                            </div>
                            <div className="p-4 border rounded-2xl border-slate-200/70 bg-white/80 dark:border-white/10 dark:bg-slate-950/40">
                                <p className="text-xs uppercase tracking-[0.24em] text-slate-500">
                                    Month activity
                                </p>
                                <p className="mt-2 text-sm font-medium text-slate-950 dark:text-white">
                                    {metrics?.recent_activity_count ?? 0} recent
                                    logs tracked
                                </p>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </section>

            <Card>
                <CardHeader>
                    <CardDescription>Attendance history</CardDescription>
                    <CardTitle>Recent Clock-in / Clock-out Logs</CardTitle>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow className="border-slate-200/70 hover:bg-transparent dark:border-white/10">
                                <TableHead className="text-slate-500">
                                    Date
                                </TableHead>
                                <TableHead className="text-slate-500">
                                    Clock in
                                </TableHead>
                                <TableHead className="text-slate-500">
                                    Clock-in photo
                                </TableHead>
                                <TableHead className="text-slate-500">
                                    Clock out
                                </TableHead>
                                <TableHead className="text-slate-500">
                                    Clock-out photo
                                </TableHead>
                                <TableHead className="text-slate-500">
                                    Worked
                                </TableHead>
                                <TableHead className="text-slate-500">
                                    Timezone
                                </TableHead>
                                <TableHead className="text-right text-slate-500">
                                    Status
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {attendanceLogs.length === 0 ? (
                                <TableRow className="border-slate-200/70 dark:border-white/10">
                                    <TableCell
                                        colSpan={8}
                                        className="py-12 text-center text-slate-500 dark:text-slate-400"
                                    >
                                        No attendance logs yet.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                attendanceLogs.map((log) => (
                                    <TableRow
                                        key={log.id}
                                        className="border-slate-200/70 dark:border-white/10"
                                    >
                                        <TableCell className="text-slate-950 dark:text-white">
                                            {log.attendance_date}
                                        </TableCell>
                                        <TableCell className="text-slate-700 dark:text-slate-300">
                                            {formatDateTime(
                                                log.clock_in_at,
                                                displayTimezone,
                                            )}
                                        </TableCell>
                                        <TableCell>
                                            <AttendancePhotoThumbnail
                                                src={log.clock_in_photo_url}
                                                alt={`Clock-in capture for ${log.attendance_date}`}
                                                timestamp={log.clock_in_at}
                                                timezone={displayTimezone}
                                                formatDateTime={formatDateTime}
                                            />
                                        </TableCell>
                                        <TableCell className="text-slate-700 dark:text-slate-300">
                                            {formatDateTime(
                                                log.clock_out_at,
                                                displayTimezone,
                                            )}
                                        </TableCell>
                                        <TableCell>
                                            <AttendancePhotoThumbnail
                                                src={log.clock_out_photo_url}
                                                alt={`Clock-out capture for ${log.attendance_date}`}
                                                timestamp={log.clock_out_at}
                                                timezone={displayTimezone}
                                                formatDateTime={formatDateTime}
                                            />
                                        </TableCell>
                                        <TableCell className="text-slate-700 dark:text-slate-300">
                                            {formatMinutes(log.worked_minutes)}
                                        </TableCell>
                                        <TableCell className="text-slate-700 dark:text-slate-300">
                                            {displayTimezone}
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <Badge
                                                variant={
                                                    log.status === "active"
                                                        ? "warning"
                                                        : "success"
                                                }
                                            >
                                                {log.status}
                                            </Badge>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </PortalLeaveWorkspaceShell>
    );
}
