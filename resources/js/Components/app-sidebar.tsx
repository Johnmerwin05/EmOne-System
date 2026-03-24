// @ts-nocheck
import * as React from "react";
import { Link, usePage } from "@inertiajs/react";
import { ChevronRight } from "lucide-react";

import { NavMain } from "@/Components/nav-main";
import { NavUser } from "@/Components/nav-user";
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarRail } from "@/Components/ui/sidebar";
import { useActiveModule } from "@/hooks/use-active-module";
import { cn } from "@/lib/utils";

export const AppSidebar = React.memo(function AppSidebar({ ...props }) {
    const { props: pageProps } = usePage();
    const { moduleConfig, currentPath } = useActiveModule();
    const user = React.useMemo(
        () =>
            pageProps.auth?.user
                ? {
                      name: pageProps.auth.user.name,
                      email: pageProps.auth.user.email,
                      avatar: null,
                  }
                : {
                      name: "EmOne User",
                      email: "user@emone.system",
                      avatar: null,
                  },
        [pageProps.auth?.user?.email, pageProps.auth?.user?.name],
    );
    const ModuleIcon = moduleConfig.icon;

    return (
        <Sidebar
            collapsible="icon"
            className="relative overflow-hidden border-r border-white/10 bg-slate-950/70 text-white backdrop-blur-xl group/sidebar"
            {...props}
        >
            <div className="absolute inset-0 app-theme-shell">
                <div className="app-theme-glow" />
                <div className="app-theme-grid" />
            </div>

            <div className="absolute inset-0 bg-slate-950/60" />

            <div className="relative z-10 flex h-full flex-col">
                <SidebarHeader className="px-3 py-4">
                    <div className="rounded-3xl shadow-[0_12px_40px_rgba(0,0,0,0.25)] backdrop-blur-xl">
                        <Link
                            href="/"
                            prefetch
                            className="flex items-center gap-3 rounded-3xl border border-white/10 bg-white/5 p-3 transition hover:bg-white/10 group-data-[collapsible=icon]:justify-center"
                        >
                            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-400/15 text-emerald-300 ring-1 ring-emerald-400/20">
                                <ModuleIcon className="h-5 w-5" />
                            </div>
                            <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
                                <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-emerald-300/90">
                                    Active module
                                </p>
                                <div className="mt-1 flex items-center gap-2">
                                    <span className="truncate text-sm font-semibold text-white">{moduleConfig.label}</span>
                                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" />
                                </div>
                                <p className="mt-1 line-clamp-2 text-xs text-slate-400">Switch back to the homepage module hub.</p>
                            </div>
                        </Link>
                    </div>
                </SidebarHeader>

                <SidebarContent className="gap-6 px-3 py-4">
                    <div className="rounded-3xl bg-white/[0.05] p-2 shadow-[0_12px_40px_rgba(0,0,0,0.22)] backdrop-blur-xl group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:p-0">
                        <NavMain items={moduleConfig.navigation} currentPath={currentPath} label={moduleConfig.label} />
                    </div>

                    <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-4 shadow-[0_12px_40px_rgba(0,0,0,0.18)] backdrop-blur-xl group-data-[collapsible=icon]:hidden">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-sky-300/90">Module brief</p>
                        <p className="mt-3 text-sm leading-6 text-slate-300">{moduleConfig.description}</p>
                        <Link
                            href="/"
                            prefetch
                            className={cn(
                                "mt-4 inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-sm font-medium text-slate-200 transition hover:bg-white/10 hover:text-white",
                                currentPath === "/" && "border-emerald-400/20 bg-emerald-400/10 text-emerald-100",
                            )}
                        >
                            Open module selector
                            <ChevronRight className="h-4 w-4" />
                        </Link>
                    </div>
                </SidebarContent>

                <SidebarFooter className="py-5">
                    <div className="rounded-3xl shadow-[0_12px_40px_rgba(0,0,0,0.22)] backdrop-blur-xl">
                        <NavUser user={user} />
                    </div>
                </SidebarFooter>
            </div>

            <SidebarRail />
        </Sidebar>
    );
});
