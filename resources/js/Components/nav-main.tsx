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

function isPathActive(currentPath: string, targetPath: string) {
    if (targetPath === "/") {
        return currentPath === "/";
    }

    return currentPath === targetPath || currentPath.startsWith(`${targetPath}/`);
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
    return (
        <SidebarGroup>
            <SidebarGroupLabel className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.28em] text-emerald-300/90">
                <Compass className="h-4 w-4" />
                <span className="pl-2">{label}</span>
            </SidebarGroupLabel>

            <SidebarMenu className="gap-2">
                {items.map((item) => {
                    const isActive = isPathActive(currentPath, item.href);
                    const Icon = item.icon;

                    return (
                        <SidebarMenuItem
                            key={item.href}
                            className="group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0 group-data-[collapsible=icon]:py-1.5"
                        >
                            <SidebarMenuButton
                                asChild
                                tooltip={item.label}
                                data-active={isActive}
                                className={cn(
                                    "h-12 items-center justify-start rounded-xl px-3 text-slate-300 transition duration-200 hover:bg-white/10 hover:text-white group-data-[collapsible=icon]:!size-11 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0 group-data-[collapsible=icon]:hover:bg-transparent",
                                    isActive && "bg-emerald-400/10 text-white ring-1 ring-emerald-400/20",
                                )}
                            >
                                <Link href={item.href} prefetch className="flex w-full items-center gap-3 group-data-[collapsible=icon]:justify-center">
                                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg">
                                        {Icon ? <Icon className={cn("h-4 w-4", isActive ? "text-white" : "text-emerald-300")} /> : null}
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
