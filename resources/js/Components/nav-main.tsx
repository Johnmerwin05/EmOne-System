// @ts-nocheck
"use client";

import * as React from "react";
import { Link, usePage } from "@inertiajs/react";
import { ChevronRight, Workflow } from "lucide-react";

import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from "@/Components/ui/collapsible";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger,
} from "@/Components/ui/dropdown-menu";
import {
    SidebarGroup,
    SidebarGroupLabel,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarMenuSub,
    SidebarMenuSubButton,
    SidebarMenuSubItem,
    useSidebar,
} from "@/Components/ui/sidebar";
import { cn } from "@/lib/utils";

function isPathActive(currentPath, targetPath) {
    if (targetPath === "/") {
        return currentPath === "/";
    }

    return currentPath === targetPath || currentPath.startsWith(`${targetPath}/`);
}

function NavMainCollapsedItem({ item, currentPath }) {
    const [open, setOpen] = React.useState(false);
    const closeTimerRef = React.useRef(null);
    const itemIsActive = item.items?.some((subItem) => isPathActive(currentPath, subItem.url));

    const clearCloseTimer = () => {
        if (closeTimerRef.current) {
            clearTimeout(closeTimerRef.current);
            closeTimerRef.current = null;
        }
    };

    const openMenu = () => {
        clearCloseTimer();
        setOpen(true);
    };

    const closeMenu = () => {
        clearCloseTimer();
        closeTimerRef.current = setTimeout(() => {
            setOpen(false);
        }, 160);
    };

    React.useEffect(() => () => clearCloseTimer(), []);

    return (
        <DropdownMenu open={open} onOpenChange={setOpen}>
            <SidebarMenuItem className="flex justify-center py-1.5">
                <DropdownMenuTrigger asChild>
                    <SidebarMenuButton
                        tooltip={item.title}
                        data-active={itemIsActive}
                        className={cn(
                            "!size-11 justify-center rounded-xl px-0 text-slate-200 transition-all duration-200 ease-out bg-transparent hover:!bg-transparent active:!bg-transparent focus:!bg-transparent focus-visible:!bg-transparent data-[state=open]:!bg-transparent [&[data-state=open]]:!bg-transparent",
                            itemIsActive && "bg-emerald-400/12 text-white ring-1 ring-emerald-400/30",
                        )}
                    >
                        {item.icon && (
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg">
                                <span
                                    onMouseEnter={item.items?.length ? openMenu : undefined}
                                    onMouseLeave={item.items?.length ? closeMenu : undefined}
                                    className="inline-flex items-center justify-center rounded-md p-1 transition-all duration-200 ease-out"
                                >
                                    <item.icon className={cn("h-4 w-4 transition-colors duration-200", itemIsActive ? "text-white" : "text-emerald-300")} />
                                </span>
                            </div>
                        )}
                        <span className="hidden">{item.title}</span>
                    </SidebarMenuButton>
                </DropdownMenuTrigger>

                {item.items?.length ? (
                    <DropdownMenuContent
                        side="right"
                        align="start"
                        sideOffset={14}
                        className="min-w-56 rounded-2xl border border-white/10 bg-slate-950/95 p-2 text-white shadow-2xl backdrop-blur-xl"
                        onMouseEnter={openMenu}
                        onMouseLeave={closeMenu}
                    >
                        <DropdownMenuLabel className="px-3 py-2 text-xs font-semibold uppercase tracking-[0.24em] text-emerald-300">
                            {item.title}
                        </DropdownMenuLabel>

                        {item.items.map((subItem) => {
                            const isActive = isPathActive(currentPath, subItem.url);

                            return (
                                <DropdownMenuItem
                                    key={subItem.title}
                                    asChild
                                    className={cn(
                                        "rounded-xl px-3 py-2.5 text-slate-300 transition-all duration-200 ease-out hover:bg-white/10 hover:text-white focus:bg-white/10 focus:text-white",
                                        isActive && "bg-emerald-400/12 text-white",
                                    )}
                                >
                                    <Link href={subItem.url}>{subItem.title}</Link>
                                </DropdownMenuItem>
                            );
                        })}
                    </DropdownMenuContent>
                ) : null}
            </SidebarMenuItem>
        </DropdownMenu>
    );
}

function NavMainExpandedItem({ item, currentPath, openItem, onOpenChange }) {
    const itemIsActive = item.items?.some((subItem) => isPathActive(currentPath, subItem.url));
    const isOpen = openItem === item.title;

    return (
        <Collapsible asChild open={isOpen} onOpenChange={(open) => onOpenChange(open ? item.title : null)} className="group/collapsible">
            <SidebarMenuItem>
                <CollapsibleTrigger asChild>
                    <SidebarMenuButton
                        tooltip={item.title}
                        data-active={itemIsActive}
                        className={cn(
                            "h-12 items-center justify-start rounded-xl px-3 text-slate-200 transition duration-200 hover:bg-white/10 hover:text-white data-[state=open]:bg-white/10 data-[state=open]:text-white data-[active=true]:bg-emerald-400/10 data-[active=true]:text-white",
                            itemIsActive && "bg-emerald-400/10 text-white ring-1 ring-emerald-400/20",
                        )}
                    >
                        {item.icon && (
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg">
                                <item.icon className={cn("h-4 w-4", itemIsActive ? "text-white" : "text-emerald-300")} />
                            </div>
                        )}

                        <span className="font-medium tracking-tight">{item.title}</span>

                        <ChevronRight className="ml-auto h-4 w-4 text-slate-400 transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90 group-hover/collapsible:text-white" />
                    </SidebarMenuButton>
                </CollapsibleTrigger>

                <CollapsibleContent>
                    <SidebarMenuSub className="mt-2 ml-5 gap-1.5 border-l border-white/10 pl-3">
                        {item.items?.map((subItem) => {
                            const isActive = isPathActive(currentPath, subItem.url);

                            return (
                                <SidebarMenuSubItem key={subItem.title}>
                                    <SidebarMenuSubButton
                                        asChild
                                        data-active={isActive}
                                        className="group rounded-xl px-3 py-2 text-slate-400 transition duration-200 hover:bg-white/6 hover:text-white data-[active=true]:bg-emerald-400/10 data-[active=true]:text-emerald-200"
                                    >
                                        <Link href={subItem.url} className="flex items-center gap-2">
                                            <span className={cn("h-1.5 w-1.5 rounded-full bg-slate-500 transition group-hover:bg-emerald-300 group-data-[active=true]:bg-emerald-300", isActive && "bg-emerald-300")} />
                                            <span className="truncate">{subItem.title}</span>
                                        </Link>
                                    </SidebarMenuSubButton>
                                </SidebarMenuSubItem>
                            );
                        })}
                    </SidebarMenuSub>
                </CollapsibleContent>
            </SidebarMenuItem>
        </Collapsible>
    );
}

export function NavMain({ items }) {
    const { state } = useSidebar();
    const { url } = usePage();
    const currentPath = React.useMemo(() => url.split("?")[0] || "/", [url]);
    const isCollapsed = state === "collapsed";
    const activeItemTitle = React.useMemo(() => items.find((item) => item.items?.some((subItem) => isPathActive(currentPath, subItem.url)))?.title ?? null, [currentPath, items]);
    const [openItem, setOpenItem] = React.useState(activeItemTitle);

    React.useEffect(() => {
        setOpenItem(activeItemTitle);
    }, [activeItemTitle]);

    return (
        <SidebarGroup>
            <SidebarGroupLabel className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.28em] text-emerald-300/90">
                <Workflow className="h-4 w-4" />
                <span className="pl-2">Workspace</span>
            </SidebarGroupLabel>

            <SidebarMenu className="gap-2">
                {items.map((item) =>
                    isCollapsed ? (
                        <NavMainCollapsedItem key={item.title} item={item} currentPath={currentPath} />
                    ) : (
                        <NavMainExpandedItem key={item.title} item={item} currentPath={currentPath} openItem={openItem} onOpenChange={setOpenItem} />
                    ),
                )}
            </SidebarMenu>
        </SidebarGroup>
    );
}
