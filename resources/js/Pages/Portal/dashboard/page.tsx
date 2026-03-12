// @ts-nocheck
import { AppSidebar } from "@/Components/app-sidebar";
import { HeaderClockWidget } from "@/Components/header-clock-widget";
import { Badge } from "@/Components/ui/badge";
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
} from "@/Components/ui/breadcrumb";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/Components/ui/card";
import { Separator } from "@/Components/ui/separator";
import {
    SidebarInset,
    SidebarProvider,
    SidebarTrigger,
} from "@/Components/ui/sidebar";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/Components/ui/table";
import { useSystemSettings } from "@/hooks/use-system-settings";
import { Head } from "@inertiajs/react";
import { Activity, CalendarDays, Clock3, ShieldCheck } from "lucide-react";
import { formatDateTime, formatMinutes } from "@/lib/utils";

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

export default function Page({ activity }) {
    const systemSettings = useSystemSettings();
    const employee = activity?.employee;
    const clock = activity?.clock;
    const metrics = activity?.metrics;
    const attendanceLogs = activity?.attendance_logs ?? [];
    const displayTimezone =
        systemSettings?.timezone ?? clock?.timezone ?? "UTC";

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
        <SidebarProvider>
            <Head title="Dashboard" />

            <div className="relative flex w-full h-screen overflow-hidden">
                <div className="app-theme-shell">
                    <div className="app-theme-glow" />
                </div>

                <div className="relative z-10 flex w-full h-screen overflow-hidden">
                    <AppSidebar />

                    <SidebarInset className="min-w-0 bg-transparent border-l border-white/10">
                        <header className="flex min-h-16 flex-wrap items-center gap-3 border-b border-white/10 bg-slate-950/50 px-4 py-3 backdrop-blur-xl transition-[width,height] ease-linear group-has-[[data-collapsible=icon]]/sidebar-wrapper:h-12">
                            <div className="flex items-center flex-1 min-w-0 gap-2">
                                <SidebarTrigger className="p-2 -ml-1 border rounded-xl border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 hover:text-white" />
                                <Separator
                                    orientation="vertical"
                                    className="h-4 mr-2 bg-white/10"
                                />
                                <Breadcrumb>
                                    <BreadcrumbList>
                                        <BreadcrumbItem className="hidden md:block">
                                            <BreadcrumbLink
                                                href="#"
                                                className="text-slate-300 hover:text-white"
                                            >
                                                Dashboard
                                            </BreadcrumbLink>
                                        </BreadcrumbItem>
                                    </BreadcrumbList>
                                </Breadcrumb>
                            </div>
                            <HeaderClockWidget />
                        </header>

                        <div className="flex flex-col flex-1 gap-6 p-4 overflow-y-auto app-scrollbar md:p-6">
                            <div className="flex flex-col w-full gap-6 mx-auto max-w-7xl">
                                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                                    {summaryCards.map((item) => {
                                        const Icon = item.icon;

                                        return (
                                            <Card key={item.title}>
                                                <CardHeader className="pb-3">
                                                    <div className="flex items-center justify-between gap-3">
                                                        <CardDescription>
                                                            {item.title}
                                                        </CardDescription>
                                                        <div className="p-2 border rounded-2xl border-white/10 bg-white/10 text-emerald-300">
                                                            <Icon className="w-4 h-4" />
                                                        </div>
                                                    </div>
                                                    <CardTitle className="text-2xl">
                                                        {item.value}
                                                    </CardTitle>
                                                </CardHeader>
                                                <CardContent>
                                                    <p className="text-sm text-slate-400">
                                                        {item.description}
                                                    </p>
                                                </CardContent>
                                            </Card>
                                        );
                                    })}
                                </div>

                                <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
                                    <Card>
                                        <CardHeader>
                                            <CardDescription>
                                                Employee snapshot
                                            </CardDescription>
                                            <CardTitle>
                                                {employee?.full_name ??
                                                    activity?.user?.name ??
                                                    "Current User"}
                                            </CardTitle>
                                        </CardHeader>
                                        <CardContent className="grid gap-4 md:grid-cols-2">
                                            <div className="p-4 border rounded-2xl border-white/10 bg-slate-950/40">
                                                <p className="text-xs uppercase tracking-[0.24em] text-slate-500">
                                                    Profile
                                                </p>
                                                <div className="mt-4 space-y-3 text-sm text-slate-300">
                                                    <div className="flex items-center justify-between gap-3">
                                                        <span>Employee ID</span>
                                                        <span className="font-medium text-white">
                                                            {employee?.employee_code ??
                                                                "�"}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center justify-between gap-3">
                                                        <span>Department</span>
                                                        <span className="font-medium text-white">
                                                            {employee?.department ??
                                                                "�"}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center justify-between gap-3">
                                                        <span>Section</span>
                                                        <span className="font-medium text-white">
                                                            {employee?.section ??
                                                                "�"}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center justify-between gap-3">
                                                        <span>Position</span>
                                                        <span className="font-medium text-white">
                                                            {employee?.position ??
                                                                "�"}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="p-4 border rounded-2xl border-white/10 bg-slate-950/40">
                                                <p className="text-xs uppercase tracking-[0.24em] text-slate-500">
                                                    Activity
                                                </p>
                                                <div className="mt-4 space-y-3 text-sm text-slate-300">
                                                    <div className="flex items-center justify-between gap-3">
                                                        <span>Status</span>
                                                        <Badge
                                                            variant={
                                                                statusTone(
                                                                    employee?.employment_status,
                                                                ) as any
                                                            }
                                                        >
                                                            {employee?.employment_status ??
                                                                "N/A"}
                                                        </Badge>
                                                    </div>
                                                    <div className="flex items-center justify-between gap-3">
                                                        <span>Timezone</span>
                                                        <span className="font-medium text-white">
                                                            {displayTimezone}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center justify-between gap-3">
                                                        <span>
                                                            Last clock in
                                                        </span>
                                                        <span className="font-medium text-white">
                                                            {formatDateTime(
                                                                clock?.last_clock_in,
                                                                displayTimezone,
                                                            )}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center justify-between gap-3">
                                                        <span>
                                                            Last clock out
                                                        </span>
                                                        <span className="font-medium text-white">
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
                                            <CardTitle>
                                                Clock-in / Clock-out
                                            </CardTitle>
                                        </CardHeader>
                                        <CardContent className="space-y-4">
                                            <div className="flex items-center justify-between gap-3 p-4 border rounded-2xl border-white/10 bg-slate-950/40">
                                                <div>
                                                    <p className="text-sm font-medium text-white">
                                                        Current status
                                                    </p>
                                                    <p className="mt-1 text-sm text-slate-400">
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
                                                <div className="p-4 border rounded-2xl border-white/10 bg-slate-950/40">
                                                    <p className="text-xs uppercase tracking-[0.24em] text-slate-500">
                                                        Server time
                                                    </p>
                                                    <p className="mt-2 text-sm font-medium text-white">
                                                        {formatDateTime(
                                                            clock?.server_time,
                                                            displayTimezone,
                                                        )}
                                                    </p>
                                                </div>
                                                <div className="p-4 border rounded-2xl border-white/10 bg-slate-950/40">
                                                    <p className="text-xs uppercase tracking-[0.24em] text-slate-500">
                                                        Month activity
                                                    </p>
                                                    <p className="mt-2 text-sm font-medium text-white">
                                                        {metrics?.recent_activity_count ??
                                                            0}{" "}
                                                        recent logs tracked
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="p-4 text-sm border rounded-2xl border-emerald-400/20 bg-emerald-500/10 text-emerald-100">
                                                Time records use a server-side
                                                timestamp and the active system
                                                timezone to prevent manual
                                                manipulation.
                                            </div>
                                        </CardContent>
                                    </Card>
                                </div>

                                <Card>
                                    <CardHeader>
                                        <CardDescription>
                                            Attendance history
                                        </CardDescription>
                                        <CardTitle>
                                            Recent Clock-in / Clock-out Logs
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent>
                                        <Table>
                                            <TableHeader>
                                                <TableRow className="border-white/10 hover:bg-transparent">
                                                    <TableHead className="text-slate-400">
                                                        Date
                                                    </TableHead>
                                                    <TableHead className="text-slate-400">
                                                        Clock in
                                                    </TableHead>
                                                    <TableHead className="text-slate-400">
                                                        Clock out
                                                    </TableHead>
                                                    <TableHead className="text-slate-400">
                                                        Worked
                                                    </TableHead>
                                                    <TableHead className="text-slate-400">
                                                        Timezone
                                                    </TableHead>
                                                    <TableHead className="text-right text-slate-400">
                                                        Status
                                                    </TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {attendanceLogs.length === 0 ? (
                                                    <TableRow className="border-white/10">
                                                        <TableCell
                                                            colSpan={6}
                                                            className="py-12 text-center text-slate-400"
                                                        >
                                                            No attendance logs
                                                            yet.
                                                        </TableCell>
                                                    </TableRow>
                                                ) : (
                                                    attendanceLogs.map(
                                                        (log) => (
                                                            <TableRow
                                                                key={log.id}
                                                                className="border-white/10"
                                                            >
                                                                <TableCell className="text-white">
                                                                    {
                                                                        log.attendance_date
                                                                    }
                                                                </TableCell>
                                                                <TableCell className="text-slate-300">
                                                                    {formatDateTime(
                                                                        log.clock_in_at,
                                                                        displayTimezone,
                                                                    )}
                                                                </TableCell>
                                                                <TableCell className="text-slate-300">
                                                                    {formatDateTime(
                                                                        log.clock_out_at,
                                                                        displayTimezone,
                                                                    )}
                                                                </TableCell>
                                                                <TableCell className="text-slate-300">
                                                                    {formatMinutes(
                                                                        log.worked_minutes,
                                                                    )}
                                                                </TableCell>
                                                                <TableCell className="text-slate-300">
                                                                    {
                                                                        displayTimezone
                                                                    }
                                                                </TableCell>
                                                                <TableCell className="text-right">
                                                                    <Badge
                                                                        variant={
                                                                            log.status ===
                                                                            "active"
                                                                                ? "warning"
                                                                                : "success"
                                                                        }
                                                                    >
                                                                        {
                                                                            log.status
                                                                        }
                                                                    </Badge>
                                                                </TableCell>
                                                            </TableRow>
                                                        ),
                                                    )
                                                )}
                                            </TableBody>
                                        </Table>
                                    </CardContent>
                                </Card>
                            </div>
                        </div>
                    </SidebarInset>
                </div>
            </div>
        </SidebarProvider>
    );
}
