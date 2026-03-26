// @ts-nocheck
import * as React from "react";
import { ChevronsUpDown, Plus, Sparkles } from "lucide-react";

import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuShortcut,
    DropdownMenuTrigger,
} from "@/Components/ui/dropdown-menu";
import {
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    useSidebar,
} from "@/Components/ui/sidebar";

export function TeamSwitcher({ teams }) {
    const { isMobile } = useSidebar();
    const [activeTeam, setActiveTeam] = React.useState(teams[0]);

    if (!activeTeam) {
        return null;
    }

    return (
        <SidebarMenu>
            <SidebarMenuItem>
                <SidebarMenuButton
                    size="lg"
                    className="h-auto rounded-3xl bg-white/5 p-3 text-white transition hover:bg-white/10 data-[state=open]:bg-white/10 data-[state=open]:text-white group-data-[collapsible=icon]:border-transparent group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:shadow-none group-data-[collapsible=icon]:hover:bg-transparent group-data-[collapsible=icon]:data-[state=open]:bg-transparent"
                >
                    <div className="flex items-center justify-center size-11 rounded-2xl bg-emerald-400/15 group-data-[collapsible=icon]:bg-transparent text-emerald-300 ring-1 ring-emerald-400/20 group-data-[collapsible=icon]:ring-transparent">
                        <activeTeam.logo className="size-5" />
                    </div>
                    <div className="grid flex-1 leading-tight text-left">
                        <span className="text-sm font-semibold text-white truncate">
                            {activeTeam.name}
                        </span>
                        <span className="text-xs truncate text-slate-400">
                            {activeTeam.plan}
                        </span>
                    </div>
                    <ChevronsUpDown className="ml-auto text-slate-400" />
                </SidebarMenuButton>
            </SidebarMenuItem>
        </SidebarMenu>
    );
}
