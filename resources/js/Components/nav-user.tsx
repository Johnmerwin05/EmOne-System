// @ts-nocheck
"use client";

import {
    BadgeCheck,
    Bell,
    ChevronsUpDown,
    CreditCard,
    LogOut,
    Sparkles,
    TriangleAlert,
} from "lucide-react";
import { router } from "@inertiajs/react";
import { useState } from "react";

import { Avatar, AvatarFallback, AvatarImage } from "@/Components/ui/avatar";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/Components/ui/dropdown-menu";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogMedia,
    AlertDialogTitle,
} from "@/Components/ui/alert-dialog";
import {
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    useSidebar,
} from "@/Components/ui/sidebar";

export function NavUser({ user }) {
    const { isMobile } = useSidebar();
    const [logoutOpen, setLogoutOpen] = useState(false);

    const handleLogout = () => {
        router.post(route("logout"));
    };

    const initials =
        user?.name
            ?.split(" ")
            ?.map((part) => part[0])
            ?.join("")
            ?.slice(0, 2)
            ?.toUpperCase() || "EM";

    return (
        <>
            <SidebarMenu>
                <SidebarMenuItem>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <SidebarMenuButton
                                size="lg"
                                className="h-14 rounded-3xl bg-white/4 p-3 text-slate-200 shadow-[0_10px_30px_rgba(0,0,0,0.2)] backdrop-blur-xl transition duration-200 hover:bg-white/10 hover:text-white data-[state=open]:border-emerald-400/20 data-[state=open]:bg-emerald-400/10 data-[state=open]:text-white"
                            >
                                <Avatar className="w-10 h-10 rounded-xl ">
                                    <AvatarImage
                                        src={user.avatar}
                                        alt={user.name}
                                    />
                                    <AvatarFallback className="text-xs font-semibold rounded-xl bg-emerald-400/15 text-emerald-200">
                                        <span className="group-data-[collapsible=icon]:mr-1.5">
                                            {initials}
                                        </span>
                                    </AvatarFallback>
                                </Avatar>

                                <div className="grid flex-1 leading-tight text-left">
                                    <span className="text-sm font-semibold text-white truncate">
                                        {user.name}
                                    </span>
                                    <span className="text-xs truncate text-slate-400">
                                        {user.email}
                                    </span>
                                </div>

                                <ChevronsUpDown className="w-4 h-4 ml-auto text-slate-400" />
                            </SidebarMenuButton>
                        </DropdownMenuTrigger>

                        <DropdownMenuContent
                            className="w-[--radix-dropdown-menu-trigger-width] min-w-64 rounded-2xl border border-white/10 bg-slate-950/95 p-2 text-slate-200 shadow-2xl backdrop-blur-xl"
                            side={isMobile ? "bottom" : "right"}
                            align="end"
                            sideOffset={8}
                        >
                            <DropdownMenuLabel className="p-0 font-normal">
                                <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-3">
                                    <Avatar className="w-10 h-10 border rounded-xl border-white/10">
                                        <AvatarImage
                                            src={user.avatar}
                                            alt={user.name}
                                        />
                                        <AvatarFallback className="text-xs font-semibold rounded-xl bg-emerald-400/15 text-emerald-200">
                                            {initials}
                                        </AvatarFallback>
                                    </Avatar>

                                    <div className="grid flex-1 leading-tight text-left">
                                        <span className="text-sm font-semibold text-white truncate">
                                            {user.name}
                                        </span>
                                        <span className="text-xs truncate text-slate-400">
                                            {user.email}
                                        </span>
                                    </div>
                                </div>
                            </DropdownMenuLabel>

                            <DropdownMenuSeparator className="my-2 bg-white/10" />

                            <DropdownMenuGroup>
                                <DropdownMenuItem className="rounded-xl px-3 py-2.5 text-slate-300 transition hover:bg-emerald-400/10 hover:text-emerald-200 focus:bg-emerald-400/10 focus:text-emerald-200">
                                    <Sparkles className="w-4 h-4 mr-2 text-emerald-300" />
                                    Upgrade to Pro
                                </DropdownMenuItem>
                            </DropdownMenuGroup>

                            <DropdownMenuSeparator className="my-2 bg-white/10" />

                            <DropdownMenuGroup>
                                <DropdownMenuItem className="rounded-xl px-3 py-2.5 text-slate-300 transition hover:bg-white/8 hover:text-white focus:bg-white/8 focus:text-white">
                                    <BadgeCheck className="w-4 h-4 mr-2 text-sky-300" />
                                    Account
                                </DropdownMenuItem>

                                <DropdownMenuItem className="rounded-xl px-3 py-2.5 text-slate-300 transition hover:bg-white/8 hover:text-white focus:bg-white/8 focus:text-white">
                                    <CreditCard className="w-4 h-4 mr-2 text-violet-300" />
                                    Billing
                                </DropdownMenuItem>

                                <DropdownMenuItem className="rounded-xl px-3 py-2.5 text-slate-300 transition hover:bg-white/8 hover:text-white focus:bg-white/8 focus:text-white">
                                    <Bell className="w-4 h-4 mr-2 text-amber-300" />
                                    Notifications
                                </DropdownMenuItem>
                            </DropdownMenuGroup>

                            <DropdownMenuSeparator className="my-2 bg-white/10" />

                            <AlertDialog
                                open={logoutOpen}
                                onOpenChange={setLogoutOpen}
                            >
                                <DropdownMenuItem
                                    className="rounded-xl px-3 py-2.5 text-rose-300 transition hover:bg-rose-500/10 hover:text-rose-200 focus:bg-rose-500/10 focus:text-rose-200"
                                    onSelect={(event) => {
                                        event.preventDefault();
                                        setLogoutOpen(true);
                                    }}
                                >
                                    <LogOut className="w-4 h-4 mr-2" />
                                    Log out
                                </DropdownMenuItem>

                                <AlertDialogContent
                                    className="border-white/10 bg-slate-950/95 text-slate-200 backdrop-blur-xl"
                                    size="sm"
                                >
                                    <AlertDialogHeader>
                                        <AlertDialogMedia className="bg-rose-500/10 text-rose-300 dark:bg-rose-500/15 dark:text-rose-300">
                                            <TriangleAlert />
                                        </AlertDialogMedia>
                                        <AlertDialogTitle className="text-white">
                                            Log out?
                                        </AlertDialogTitle>
                                        <AlertDialogDescription className="text-slate-400">
                                            You will need to sign in again to
                                            continue using EmOne System.
                                        </AlertDialogDescription>
                                    </AlertDialogHeader>

                                    <AlertDialogFooter>
                                        <AlertDialogCancel
                                            variant="outline"
                                            className="border-white/10 bg-white/5 text-slate-200 hover:bg-white/10"
                                        >
                                            Cancel
                                        </AlertDialogCancel>

                                        <AlertDialogAction
                                            variant="destructive"
                                            onClick={handleLogout}
                                            className="text-white bg-rose-500 hover:bg-rose-400"
                                        >
                                            Log out
                                        </AlertDialogAction>
                                    </AlertDialogFooter>
                                </AlertDialogContent>
                            </AlertDialog>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </SidebarMenuItem>
            </SidebarMenu>
        </>
    );
}
