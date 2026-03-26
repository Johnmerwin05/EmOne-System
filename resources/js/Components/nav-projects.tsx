// @ts-nocheck
import { Link, usePage } from "@inertiajs/react";
import { Settings2 } from "lucide-react";

import { cn } from "@/lib/utils";
import {
    SidebarGroup,
    SidebarGroupLabel,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from "@/Components/ui/sidebar";

function isPathActive(currentPath, targetPath) {
    if (targetPath === "/") {
        return currentPath === "/";
    }

    return (
        currentPath === targetPath || currentPath.startsWith(`${targetPath}/`)
    );
}

export function NavMaintenances({ maintenances }) {
    const { url } = usePage();
    const currentPath = url.split("?")[0] || "/";

    return (
        <SidebarGroup>
            <SidebarGroupLabel className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.25em] text-sky-300/90">
                <Settings2 className="w-4 h-4 " />
                <span className="pl-2">System</span>
            </SidebarGroupLabel>

            <SidebarMenu className="gap-2">
                {maintenances.map((item) => {
                    const isActive = isPathActive(currentPath, item.url);

                    return (
                        <SidebarMenuItem
                            key={item.name}
                            className="group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0 group-data-[collapsible=icon]:py-1.5"
                        >
                            <SidebarMenuButton
                                asChild
                                isActive={isActive}
                                tooltip={item.name}
                                className={cn(
                                    "h-12 items-center justify-start rounded-xl border border-transparent px-3 text-slate-300 transition duration-200 hover:bg-white/10 hover:text-white group-data-[collapsible=icon]:!size-11 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:border-transparent group-data-[collapsible=icon]:px-0 group-data-[collapsible=icon]:hover:bg-transparent data-[active=true]:border-sky-400/20 data-[active=true]:bg-sky-400/10 data-[active=true]:text-white data-[active=true]:ring-1 data-[active=true]:ring-sky-400/15 data-[active=true]:shadow-[inset_3px_0_0_rgba(56,189,248,0.55)] dark:data-[active=true]:bg-sky-400/12 dark:data-[active=true]:text-sky-50 group-data-[collapsible=icon]:data-[active=true]:border-transparent group-data-[collapsible=icon]:data-[active=true]:bg-transparent group-data-[collapsible=icon]:data-[active=true]:ring-0 group-data-[collapsible=icon]:data-[active=true]:shadow-none",
                                )}
                            >
                                <Link
                                    href={item.url}
                                    className="flex w-full items-center gap-3 group-data-[collapsible=icon]:justify-center"
                                >
                                    <div className="flex items-center justify-center w-8 h-8 rounded-lg shrink-0">
                                        <item.icon
                                            className={cn(
                                                "h-4 w-4",
                                                isActive
                                                    ? "text-sky-50"
                                                    : "text-sky-300",
                                            )}
                                        />
                                    </div>
                                    <span className="font-medium group-data-[collapsible=icon]:hidden">
                                        {item.name}
                                    </span>
                                </Link>
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                    );
                })}
            </SidebarMenu>
        </SidebarGroup>
    );
}
