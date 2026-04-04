// @ts-nocheck
import * as React from "react";
import { Link } from "@inertiajs/react";
import { ChevronRight } from "lucide-react";

import { NavMain } from "@/Components/nav-main";
import {
    Sidebar,
    SidebarContent,
    SidebarHeader,
    SidebarRail,
} from "@/Components/ui/sidebar";
import { useActiveModule } from "@/hooks/use-active-module";
import { cn } from "@/lib/utils";

export const AppSidebar = React.memo(function AppSidebar({ ...props }) {
    const { moduleConfig, currentPath } = useActiveModule();
    const ModuleIcon = moduleConfig.icon;

    return (
        <Sidebar
            collapsible="icon"
            className="relative overflow-hidden border-r group/sidebar border-slate-200/70 bg-white/70 text-slate-900 backdrop-blur-xl dark:border-white/10 dark:bg-slate-950/70 dark:text-white"
            {...props}
        >
            <div className="absolute inset-0 app-theme-shell">
                <div className="app-theme-glow" />
                <div className="app-theme-grid" />
            </div>

            <div className="absolute inset-0 bg-white/60 dark:bg-slate-950/60" />

            <div className="relative z-10 flex flex-col h-full">
                <SidebarHeader className="px-3 py-4">
                    <div className="rounded-3xl shadow-[0_12px_40px_rgba(0,0,0,0.25)] backdrop-blur-xl">
                        <Link
                            href="/"
                            prefetch
                            className="flex items-center gap-3 rounded-3xl border border-slate-200/70 bg-white/80 p-3 transition hover:bg-white group-data-[collapsible=icon]:justify-center dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10"
                        >
                            <div className="flex items-center justify-center h-11 w-11 rounded-2xl bg-emerald-400/15 text-emerald-600 ring-1 ring-emerald-400/20 dark:text-emerald-300">
                                <ModuleIcon className="w-5 h-5" />
                            </div>
                            <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
                                <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-emerald-600/90 dark:text-emerald-300/90">
                                    Active module
                                </p>
                                <div className="flex items-center gap-2 mt-1">
                                    <span className="text-sm font-semibold truncate text-slate-950 dark:text-white">
                                        {moduleConfig.label}
                                    </span>
                                    <ChevronRight className="w-4 h-4 shrink-0 text-slate-400 dark:text-slate-500" />
                                </div>
                                <p className="mt-1 text-xs line-clamp-2 text-slate-600 dark:text-slate-400">
                                    Switch back to the homepage module hub.
                                </p>
                            </div>
                        </Link>
                    </div>
                </SidebarHeader>

                <SidebarContent className="gap-6 px-3 py-4">
                    <div className="rounded-3xl bg-white/60 p-2 shadow-[0_12px_40px_rgba(15,23,42,0.08)] backdrop-blur-xl group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:p-0 dark:bg-white/[0.05] dark:shadow-[0_12px_40px_rgba(0,0,0,0.22)]">
                        <NavMain
                            items={moduleConfig.navigation}
                            currentPath={currentPath}
                            label={moduleConfig.label}
                        />
                    </div>
                </SidebarContent>
            </div>

            <SidebarRail />
        </Sidebar>
    );
});
