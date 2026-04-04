// @ts-nocheck
import {
    Activity,
    BarChart3,
    Clock3,
    Layers3,
    Sparkles,
    Users2,
} from "lucide-react";
import { Head } from "@inertiajs/react";

import { AppSidebar } from "@/Components/app-sidebar";
import { NavUser, NotificationBell } from "@/Components/nav-user";
import { Separator } from "@/Components/ui/separator";
import {
    SidebarInset,
    SidebarProvider,
    SidebarTrigger,
} from "@/Components/ui/sidebar";

const stats = [
    {
        title: "Active Employees",
        value: "1,284",
        change: "+12.5%",
        icon: Users2,
        tone: "text-emerald-300",
    },
    {
        title: "Attendance Rate",
        value: "96.8%",
        change: "+3.2%",
        icon: Clock3,
        tone: "text-sky-300",
    },
    {
        title: "Open Requests",
        value: "87",
        change: "-5.4%",
        icon: Layers3,
        tone: "text-violet-300",
    },
    {
        title: "Productivity Score",
        value: "89.4",
        change: "+8.1%",
        icon: Activity,
        tone: "text-amber-300",
    },
];

const activities = [
    "Payroll processing completed for March batch",
    "14 leave requests are awaiting approval",
    "3 department updates were published today",
    "System audit captured zero critical issues",
];

export default function Page() {
    return (
        <SidebarProvider>
            <Head title="Dashboard" />
            <div className="app-theme-shell">
                <div className="app-theme-glow" />
                <div className="app-theme-grid" />

                <AppSidebar />

                <SidebarInset className="border-l border-white/10 bg-transparent">
                    <header className="sticky top-0 z-20 border-b border-white/10 bg-slate-950/60 backdrop-blur-xl">
                        <div className="flex h-20 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
                            <div className="flex items-center gap-3">
                                <SidebarTrigger className="rounded-xl border border-white/10 bg-white/5 p-2 text-slate-200 hover:bg-white/10 hover:text-white" />
                                <Separator orientation="vertical" className="h-6 bg-white/10" />
                                <div>
                                    <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.28em] text-emerald-300">
                                        <Sparkles className="h-3.5 w-3.5" />
                                        Command Center
                                    </div>
                                    <h1 className="mt-1 text-lg font-semibold text-white sm:text-xl">
                                        Dashboard overview
                                    </h1>
                                </div>
                            </div>
                            <div className="hidden rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-300 shadow-lg backdrop-blur md:block">
                                Tuesday snapshot � March 10, 2026
                            </div>
                        </div>
                    </header>

                    <div className="relative flex flex-1 flex-col gap-6 px-4 py-6 pb-16 sm:px-6 sm:pb-20 lg:px-8">
                        <section className="grid gap-6 xl:grid-cols-[1.35fr_0.65fr]">
                            <div className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-2xl backdrop-blur-xl">
                                <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
                                    <div className="max-w-2xl">
                                        <p className="text-sm font-medium uppercase tracking-[0.25em] text-emerald-300">
                                            Welcome back
                                        </p>
                                        <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                                            Manage your operations with clarity and speed.
                                        </h2>
                                        <p className="mt-3 max-w-xl text-sm leading-7 text-slate-300 sm:text-base">
                                            A cleaner workspace for HR, payroll, reporting, and admin actions � aligned with the modern visual language of your new login experience.
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <button className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-medium text-slate-200 transition hover:bg-white/10 hover:text-white">
                                            Export report
                                        </button>
                                        <button className="rounded-2xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400">
                                            Create request
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <div className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-2xl backdrop-blur-xl">
                                <div className="flex items-center gap-3 text-sm font-medium uppercase tracking-[0.25em] text-sky-300">
                                    <BarChart3 className="h-4 w-4" />
                                    Performance
                                </div>
                                <div className="mt-6 space-y-4">
                                    <div>
                                        <div className="flex items-center justify-between text-sm text-slate-300">
                                            <span>Operational efficiency</span>
                                            <span className="font-semibold text-white">82%</span>
                                        </div>
                                        <div className="mt-2 h-2 rounded-full bg-white/10">
                                            <div className="h-2 w-[82%] rounded-full bg-emerald-400" />
                                        </div>
                                    </div>
                                    <div>
                                        <div className="flex items-center justify-between text-sm text-slate-300">
                                            <span>Team engagement</span>
                                            <span className="font-semibold text-white">74%</span>
                                        </div>
                                        <div className="mt-2 h-2 rounded-full bg-white/10">
                                            <div className="h-2 w-[74%] rounded-full bg-sky-400" />
                                        </div>
                                    </div>
                                    <div>
                                        <div className="flex items-center justify-between text-sm text-slate-300">
                                            <span>System health</span>
                                            <span className="font-semibold text-white">98%</span>
                                        </div>
                                        <div className="mt-2 h-2 rounded-full bg-white/10">
                                            <div className="h-2 w-[98%] rounded-full bg-violet-400" />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </section>

                        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                            {stats.map((item) => (
                                <div
                                    key={item.title}
                                    className="rounded-3xl border border-white/10 bg-white/5 p-5 shadow-xl backdrop-blur-xl"
                                >
                                    <div className="flex items-start justify-between gap-4">
                                        <div>
                                            <p className="text-sm text-slate-400">{item.title}</p>
                                            <p className="mt-3 text-3xl font-semibold text-white">
                                                {item.value}
                                            </p>
                                        </div>
                                        <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
                                            <item.icon className={`h-5 w-5 ${item.tone}`} />
                                        </div>
                                    </div>
                                    <p className="mt-4 text-sm text-slate-400">
                                        <span className="font-medium text-emerald-300">
                                            {item.change}
                                        </span>{" "}
                                        from last period
                                    </p>
                                </div>
                            ))}
                        </section>

                        <section className="grid gap-6 xl:grid-cols-[1fr_0.8fr]">
                            <div className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-2xl backdrop-blur-xl">
                                <div className="flex items-center justify-between gap-4">
                                    <div>
                                        <p className="text-sm font-medium uppercase tracking-[0.25em] text-violet-300">
                                            Recent activity
                                        </p>
                                        <h3 className="mt-2 text-xl font-semibold text-white">
                                            Team and system updates
                                        </h3>
                                    </div>
                                    <button className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-300 transition hover:bg-white/10 hover:text-white">
                                        View all
                                    </button>
                                </div>
                                <div className="mt-6 space-y-3">
                                    {activities.map((activity, index) => (
                                        <div
                                            key={activity}
                                            className="flex items-start gap-4 rounded-2xl border border-white/10 bg-slate-950/40 p-4"
                                        >
                                            <div className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-full bg-emerald-400/10 text-sm font-semibold text-emerald-300 ring-1 ring-emerald-400/20">
                                                0{index + 1}
                                            </div>
                                            <div>
                                                <p className="text-sm font-medium text-white">
                                                    {activity}
                                                </p>
                                                <p className="mt-1 text-xs text-slate-500">
                                                    Updated a few moments ago
                                                </p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-2xl backdrop-blur-xl">
                                <p className="text-sm font-medium uppercase tracking-[0.25em] text-amber-300">
                                    Quick insights
                                </p>
                                <div className="mt-5 space-y-4">
                                    <div className="rounded-2xl border border-white/10 bg-slate-950/40 p-4">
                                        <p className="text-sm text-slate-400">Pending approvals</p>
                                        <p className="mt-2 text-2xl font-semibold text-white">24</p>
                                    </div>
                                    <div className="rounded-2xl border border-white/10 bg-slate-950/40 p-4">
                                        <p className="text-sm text-slate-400">Payroll sync status</p>
                                        <p className="mt-2 text-2xl font-semibold text-white">Healthy</p>
                                    </div>
                                    <div className="rounded-2xl border border-white/10 bg-slate-950/40 p-4">
                                        <p className="text-sm text-slate-400">Next release window</p>
                                        <p className="mt-2 text-2xl font-semibold text-white">Mar 18</p>
                                    </div>
                                </div>
                            </div>
                        </section>
                    </div>
                </SidebarInset>
            </div>
        </SidebarProvider>
    );
}



