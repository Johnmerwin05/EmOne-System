// @ts-nocheck
import * as React from "react";
import { Link } from "@inertiajs/react";
import { Compass } from "lucide-react";

import { cn } from "@/lib/utils";
import { SidebarGroup, SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/Components/ui/sidebar";

type NavItem = {
    label: string;
    href: string;
    icon?: React.ComponentType<{ className?: string }>;
};

function matchesPath(currentPath: string, targetPath: string) {
    if (targetPath === "/") {
        return currentPath === "/";
    }

    return (
        currentPath === targetPath || currentPath.startsWith(`${targetPath}/`)
    );
}

function getActiveHref(currentPath: string, items: NavItem[]) {
    const matchedItems = items.filter((item) => matchesPath(currentPath, item.href));

    if (matchedItems.length === 0) {
        return null;
    }

    return matchedItems.sort((left, right) => right.href.length - left.href.length)[0]
        .href;
}

export const NavMain = React.memo(function NavMain({
    items,
    currentPath,
    label = "Workspace",
}: {
    items: NavItem[];
    currentPath: string;
    label?: string;
}) {
    const activeHref = React.useMemo(
        () => getActiveHref(currentPath, items),
        [currentPath, items],
    );

    return (
        <SidebarGroup>
            <SidebarGroupLabel className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.28em] text-emerald-600/90 dark:text-emerald-300/90">
                <Compass className="h-4 w-4" />
                <span className="pl-2">{label}</span>
            </SidebarGroupLabel>

            <SidebarMenu className="gap-2">
                {items.map((item) => {
                    const isActive = activeHref === item.href;
                    const Icon = item.icon;

                    return (
                        <SidebarMenuItem
                            key={item.href}
                            className="group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0 group-data-[collapsible=icon]:py-1.5"
                        >
                            <SidebarMenuButton
                                asChild
                                isActive={isActive}
                                tooltip={item.label}
                                className={cn(
                                    "h-12 items-center justify-start rounded-xl border border-transparent px-3 text-slate-600 transition duration-200 hover:bg-white hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white group-data-[collapsible=icon]:!size-11 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:border-transparent group-data-[collapsible=icon]:px-0 group-data-[collapsible=icon]:hover:bg-transparent data-[active=true]:border-emerald-400/20 data-[active=true]:bg-emerald-400/10 data-[active=true]:text-emerald-700 data-[active=true]:ring-1 data-[active=true]:ring-emerald-400/15 data-[active=true]:shadow-[inset_3px_0_0_rgba(52,211,153,0.55)] dark:data-[active=true]:bg-emerald-400/12 dark:data-[active=true]:text-emerald-50 group-data-[collapsible=icon]:data-[active=true]:border-transparent group-data-[collapsible=icon]:data-[active=true]:bg-transparent group-data-[collapsible=icon]:data-[active=true]:ring-0 group-data-[collapsible=icon]:data-[active=true]:shadow-none",
                                )}
                            >
                                <Link href={item.href} prefetch className="flex w-full items-center gap-3 group-data-[collapsible=icon]:justify-center">
                                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg">
                                        {Icon ? <Icon className={cn("h-4 w-4", isActive ? "text-emerald-700 dark:text-emerald-50" : "text-emerald-600 dark:text-emerald-300")} /> : null}
                                    </div>
                                    <span className="font-medium group-data-[collapsible=icon]:hidden">{item.label}</span>
                                </Link>
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                    );
                })}
            </SidebarMenu>
        </SidebarGroup>
    );
});
