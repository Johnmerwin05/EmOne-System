// @ts-nocheck
import * as React from "react";
import { Head } from "@inertiajs/react";
import { ChevronRight } from "lucide-react";

import { AppSidebar } from "@/Components/app-sidebar";
import { NavUser, NotificationBell } from "@/Components/nav-user";
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbList,
    BreadcrumbPage,
} from "@/Components/ui/breadcrumb";
import { Separator } from "@/Components/ui/separator";
import {
    SidebarInset,
    SidebarProvider,
    SidebarTrigger,
} from "@/Components/ui/sidebar";
import { cn } from "@/lib/utils";

export function ManagementWorkspaceShell({
    title,
    description,
    eyebrow = "HRIS workspace",
    breadcrumb,
    children,
    contentClassName,
}: {
    title: string;
    description: string;
    eyebrow?: string;
    breadcrumb: string[];
    children: React.ReactNode;
    contentClassName?: string;
}) {
    return (
        <SidebarProvider>
            <Head title={title} />

            <div className="relative flex w-full h-screen overflow-hidden">
                <div className="app-theme-shell">
                    <div className="app-theme-glow" />
                </div>

                <div className="relative z-10 flex w-full h-screen overflow-hidden">
                    <AppSidebar />

                    <SidebarInset className="min-w-0 bg-transparent border-l border-white/10">
                        <div className="flex flex-col h-full min-h-0">
                            <header className="sticky top-0 z-30 flex min-h-16 flex-wrap items-center gap-3 border-b border-slate-200/70 bg-white/75 px-4 py-3 backdrop-blur-xl dark:border-white/10 dark:bg-slate-950/75">
                                <div className="flex min-w-0 flex-1 items-center gap-2">
                                    <SidebarTrigger className="-ml-1 rounded-xl border border-slate-200/70 bg-white/80 p-2 text-slate-700 hover:bg-white hover:text-slate-950 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white" />
                                    <Separator orientation="vertical" className="mr-2 h-4 bg-slate-300 dark:bg-white/10" />
                                    <Breadcrumb>
                                        <BreadcrumbList>
                                            {breadcrumb.map((item, index) => (
                                                <React.Fragment key={item}>
                                                    {index > 0 && <ChevronRight className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />}
                                                    <BreadcrumbItem>
                                                        <BreadcrumbPage className="text-slate-600 dark:text-slate-300">
                                                            {item}
                                                        </BreadcrumbPage>
                                                    </BreadcrumbItem>
                                                </React.Fragment>
                                            ))}
                                        </BreadcrumbList>
                                    </Breadcrumb>
                                </div>
                                <div className="flex items-center gap-2">
                                    <NotificationBell />
                                    <NavUser />
                                </div>
                            </header>

                            <main className={cn("app-scrollbar flex-1 overflow-y-auto p-4 md:p-6", contentClassName)}>
                                <div className="mx-auto flex h-full w-full max-w-7xl flex-col gap-6">
                                    <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                                        <div>
                                            <p className="text-sm font-medium uppercase tracking-[0.28em] text-emerald-600 dark:text-emerald-300">{eyebrow}</p>
                                            <h1 className="mt-2 text-3xl font-semibold text-slate-950 dark:text-white">{title}</h1>
                                            <p className="mt-2 max-w-3xl text-sm text-slate-600 dark:text-slate-400">{description}</p>
                                        </div>
                                    </div>

                                    {children}
                                </div>
                            </main>
                        </div>
                    </SidebarInset>
                </div>
            </div>
        </SidebarProvider>
    );
}

export function SectionCard({ className, children }: { className?: string; children: React.ReactNode; }) {
    return (
        <section className={cn("rounded-3xl border border-slate-200/70 bg-white/80 p-5 shadow-xl backdrop-blur-xl dark:border-white/10 dark:bg-white/5 dark:shadow-2xl", className)}>
            {children}
        </section>
    );
}
