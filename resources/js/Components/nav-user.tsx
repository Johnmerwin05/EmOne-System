// @ts-nocheck
"use client";

import * as React from "react";
import {
    BadgeCheck,
    Bell,
    ChevronsUpDown,
    CreditCard,
    LogOut,
    MoonStar,
    SunMedium,
    TriangleAlert,
} from "lucide-react";
import { router, usePage } from "@inertiajs/react";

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
import { Button } from "@/Components/ui/button";
import { ConfirmationDialog } from "@/Components/ui/confirmation-dialog";
import {
    fetchNotifications,
    markAllNotificationsRead,
    markNotificationRead,
} from "@/services/notifications";
import { useTheme } from "@/hooks/use-theme";
import { useUserRealtime } from "@/lib/realtime";
import { sonnerToast } from "@/lib/sonner-toast";
import type { RealtimeNotificationItem } from "@/types/notification";

function useCurrentUser() {
    const page = usePage<any>();
    const user = page?.props?.auth?.user;

    return React.useMemo(
        () =>
            user
                ? {
                      name: user.name,
                      email: user.email,
                      avatar: null,
                  }
                : {
                      name: "EmOne User",
                      email: "user@emone.system",
                      avatar: null,
                  },
        [user?.email, user?.name],
    );
}

export const NotificationBell = React.memo(function NotificationBell() {
    const [menuOpen, setMenuOpen] = React.useState(false);
    const [notificationItems, setNotificationItems] = React.useState<
        RealtimeNotificationItem[]
    >([]);
    const [unreadCount, setUnreadCount] = React.useState(0);
    const [notificationsLoaded, setNotificationsLoaded] = React.useState(false);
    const [markingAllRead, setMarkingAllRead] = React.useState(false);
    const knownNotificationIds = React.useRef<Set<string>>(new Set());

    const rememberNotificationIds = React.useCallback(
        (items: RealtimeNotificationItem[]) => {
            items.forEach((item) => {
                knownNotificationIds.current.add(item.id);
            });
        },
        [],
    );

    const loadNotifications = React.useCallback(async () => {
        const response = await fetchNotifications();
        setNotificationItems(response.data);
        setUnreadCount(response.unread_count);
        setNotificationsLoaded(true);
        rememberNotificationIds(response.data);
    }, [rememberNotificationIds]);

    React.useEffect(() => {
        void loadNotifications().catch(() => {});
    }, [loadNotifications]);

    React.useEffect(() => {
        if (menuOpen && !notificationsLoaded) {
            void loadNotifications();
        }
    }, [loadNotifications, menuOpen, notificationsLoaded]);

    useUserRealtime(
        React.useCallback(
            (event) => {
                if (event.type !== "notifications.changed") {
                    return;
                }

                const items =
                    (event.payload.items as RealtimeNotificationItem[]) ?? [];
                const nextUnreadCount = Number(event.payload.unread_count ?? 0);
                const newUnreadItems = items.filter(
                    (item) =>
                        !item.read_at &&
                        !knownNotificationIds.current.has(item.id),
                );

                setNotificationItems(items);
                setUnreadCount(nextUnreadCount);
                setNotificationsLoaded(true);
                rememberNotificationIds(items);

                newUnreadItems.slice(0, 3).forEach((item) => {
                    sonnerToast(item.title, {
                        description: item.body,
                        action: item.url
                            ? {
                                  label: "Open",
                                  onClick: () => router.visit(item.url!),
                              }
                            : undefined,
                    });
                });
            },
            [rememberNotificationIds],
        ),
        true,
    );

    const handleMarkAllRead = React.useCallback(async () => {
        if (markingAllRead || unreadCount === 0) {
            return;
        }

        const previousUnreadCount = unreadCount;
        const previousItems = notificationItems;
        const readAt = new Date().toISOString();

        setMarkingAllRead(true);
        setUnreadCount(0);
        setNotificationItems((current) =>
            current.map((item) => ({
                ...item,
                read_at: item.read_at ?? readAt,
            })),
        );

        try {
            await markAllNotificationsRead();
        } catch (error) {
            setUnreadCount(previousUnreadCount);
            setNotificationItems(previousItems);
            sonnerToast("Unable to mark notifications as read.", {
                description: "Please try again.",
            });
        } finally {
            setMarkingAllRead(false);
        }
    }, [markingAllRead, notificationItems, unreadCount]);

    const handleNotificationClick = React.useCallback(
        (item: RealtimeNotificationItem) => {
            setMenuOpen(false);

            if (!item.read_at) {
                const readAt = new Date().toISOString();

                setUnreadCount((current) => Math.max(0, current - 1));
                setNotificationItems((current) =>
                    current.map((candidate) =>
                        candidate.id === item.id
                            ? {
                                  ...candidate,
                                  read_at: candidate.read_at ?? readAt,
                              }
                            : candidate,
                    ),
                );

                void markNotificationRead(item.id).catch(() => {
                    setUnreadCount((current) => current + 1);
                    setNotificationItems((current) =>
                        current.map((candidate) =>
                            candidate.id === item.id
                                ? {
                                      ...candidate,
                                      read_at: item.read_at,
                                  }
                                : candidate,
                        ),
                    );
                    sonnerToast("Unable to mark notification as read.", {
                        description: "Please try again.",
                    });
                });
            }

            if (item.url) {
                router.visit(item.url);
            }
        },
        [],
    );

    return (
        <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
            <DropdownMenuTrigger asChild>
                <Button
                    type="button"
                    variant="outline"
                    className="relative h-10 rounded-2xl border-slate-300/70 bg-slate-800 px-3 !text-white shadow-sm hover:bg-slate-700 hover:!text-white focus:!text-white active:!text-white dark:border-white/10 dark:bg-white/5 dark:!text-white dark:hover:bg-white/10 dark:hover:!text-white"
                >
                    <Bell className="w-4 h-4 text-amber-500 dark:text-amber-300" />

                    {unreadCount > 0 ? (
                        <span className="absolute -right-1 -top-1 inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-emerald-500 px-1 text-[11px] font-semibold !text-white">
                            {unreadCount > 9 ? "9+" : unreadCount}
                        </span>
                    ) : null}
                </Button>
            </DropdownMenuTrigger>

            <DropdownMenuContent
                className="p-2 border shadow-2xl w-80 rounded-2xl border-slate-200/70 bg-white/95 text-slate-700 backdrop-blur-xl dark:border-white/10 dark:bg-slate-950/95 dark:text-slate-200"
                align="end"
                sideOffset={8}
            >
                <DropdownMenuLabel className="px-2 py-2">
                    <div className="flex items-center justify-between gap-3">
                        <div>
                            <p className="text-sm font-semibold text-slate-950 dark:text-white">
                                Notifications
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                Live alerts powered by EmOne
                            </p>
                        </div>
                        {unreadCount > 0 ? (
                            <button
                                type="button"
                                onClick={() => {
                                    void handleMarkAllRead();
                                }}
                                disabled={markingAllRead}
                                className="text-[11px] font-medium text-emerald-600 hover:text-emerald-500 dark:text-emerald-300 dark:hover:text-emerald-200"
                            >
                                Mark all read
                            </button>
                        ) : null}
                    </div>
                </DropdownMenuLabel>

                <DropdownMenuSeparator className="my-1 bg-slate-200 dark:bg-white/10" />

                <div className="px-1 py-1 space-y-2 overflow-y-auto max-h-80 app-scrollbar">
                    {notificationItems.length === 0 ? (
                        <div className="rounded-xl border border-slate-200/70 bg-white/70 px-3 py-3 text-sm text-slate-500 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400">
                            No notifications yet.
                        </div>
                    ) : (
                        notificationItems.map((item) => (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => handleNotificationClick(item)}
                                className="block w-full rounded-xl border border-slate-200/70 bg-white/75 px-3 py-3 text-left transition hover:bg-slate-100 dark:border-white/10 dark:bg-white/[0.03] dark:hover:bg-white/[0.06]"
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="text-sm font-medium text-slate-950 dark:text-white">
                                            {item.title}
                                        </p>
                                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                            {item.body}
                                        </p>
                                    </div>
                                    {!item.read_at ? (
                                        <span className="mt-1 h-2.5 w-2.5 rounded-full bg-emerald-500" />
                                    ) : null}
                                </div>
                            </button>
                        ))
                    )}
                </div>
            </DropdownMenuContent>
        </DropdownMenu>
    );
});

export const NavUser = React.memo(function NavUser() {
    const user = useCurrentUser();
    const [logoutOpen, setLogoutOpen] = React.useState(false);
    const { isDark, toggleTheme } = useTheme();

    const handleLogout = React.useCallback(() => {
        router.post(route("logout"));
    }, []);

    const initials = React.useMemo(
        () =>
            user?.name
                ?.split(" ")
                ?.map((part) => part[0])
                ?.join("")
                ?.slice(0, 2)
                ?.toUpperCase() || "EM",
        [user?.name],
    );

    return (
        <>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button
                        type="button"
                        variant="outline"
                        className="h-10 px-2 py-6 text-white rounded-2xl bg-slate-800 hover:bg-slate-700 dark:bg-white/5 dark:text-white dark:hover:bg-white/10"
                    >
                        <Avatar className="w-8 h-8 rounded-xl">
                            <AvatarImage src={user.avatar} alt={user.name} />
                            <AvatarFallback className="text-xs font-semibold rounded-xl bg-emerald-400/15 text-emerald-700 dark:text-emerald-200">
                                {initials}
                            </AvatarFallback>
                        </Avatar>
                        <div className="hidden min-w-0 text-left md:block">
                            <div className="text-sm font-semibold truncate text-slate-950 dark:text-white">
                                {user.name}
                            </div>
                            <div className="text-xs truncate text-slate-500 dark:text-slate-400">
                                {user.email}
                            </div>
                        </div>
                        <ChevronsUpDown className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                    </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent
                    className="p-2 border shadow-2xl w-72 rounded-2xl border-slate-200/70 bg-white/95 text-slate-700 backdrop-blur-xl dark:border-white/10 dark:bg-slate-950/95 dark:text-slate-200"
                    align="end"
                    sideOffset={8}
                >
                    <DropdownMenuLabel className="p-0 font-normal">
                        <div className="flex items-center gap-3 rounded-xl border border-slate-200/70 bg-white/80 px-3 py-3 dark:border-white/10 dark:bg-white/[0.04]">
                            <Avatar className="w-10 h-10 border rounded-xl border-slate-200/70 dark:border-white/10">
                                <AvatarImage
                                    src={user.avatar}
                                    alt={user.name}
                                />
                                <AvatarFallback className="text-xs font-semibold rounded-xl bg-emerald-400/15 text-emerald-700 dark:text-emerald-200">
                                    {initials}
                                </AvatarFallback>
                            </Avatar>

                            <div className="grid flex-1 leading-tight text-left">
                                <span className="text-sm font-semibold truncate text-slate-950 dark:text-white">
                                    {user.name}
                                </span>
                                <span className="text-xs truncate text-slate-500 dark:text-slate-400">
                                    {user.email}
                                </span>
                            </div>
                        </div>
                    </DropdownMenuLabel>

                    <DropdownMenuSeparator className="my-2 bg-slate-200 dark:bg-white/10" />

                    <DropdownMenuGroup>
                        <DropdownMenuItem
                            className="rounded-xl px-3 py-2.5 text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 focus:bg-slate-100 focus:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-600 dark:hover:text-slate-200 dark:focus:bg-slate-600 dark:focus:text-white"
                            onSelect={(event) => {
                                event.preventDefault();
                                router.visit("/profile");
                            }}
                        >
                            <BadgeCheck className="w-4 h-4 mr-2 text-sky-500 dark:text-sky-300" />
                            Profile
                        </DropdownMenuItem>

                        <DropdownMenuItem
                            className="rounded-xl px-3 py-2.5 text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 focus:bg-slate-100 focus:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-600 dark:hover:text-white dark:focus:bg-slate-600dark:focus:text-white"
                            onSelect={(event) => {
                                event.preventDefault();
                                toggleTheme();
                            }}
                        >
                            {isDark ? (
                                <SunMedium className="w-4 h-4 mr-2 text-amber-500 dark:text-amber-300" />
                            ) : (
                                <MoonStar className="w-4 h-4 mr-2 text-sky-600 dark:text-sky-300" />
                            )}
                            {isDark ? "Light Mode" : "Dark Mode"}
                        </DropdownMenuItem>

                        <DropdownMenuItem className="rounded-xl px-3 py-2.5 text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 focus:bg-slate-100 focus:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-600 dark:hover:text-white dark:focus:bg-slate-600 dark:focus:text-white">
                            <CreditCard className="w-4 h-4 mr-2 text-violet-500 dark:text-violet-300" />
                            Support
                        </DropdownMenuItem>
                    </DropdownMenuGroup>

                    <DropdownMenuSeparator className="my-2 bg-slate-200 dark:bg-white/10" />

                    <ConfirmationDialog
                        open={logoutOpen}
                        onOpenChange={setLogoutOpen}
                        title="Log out?"
                        description="You will need to sign in again to continue using EmOne System."
                        confirmText="Log out"
                        onConfirm={handleLogout}
                        icon={TriangleAlert}
                        tone="destructive"
                    />
                    <DropdownMenuItem
                        className="rounded-xl px-3 py-2.5 text-rose-700 transition hover:bg-rose-500/10 hover:text-rose-800 focus:bg-rose-500/10 focus:text-rose-800 dark:text-rose-300 dark:hover:text-rose-200 dark:focus:text-rose-200"
                        onSelect={(event) => {
                            event.preventDefault();
                            setLogoutOpen(true);
                        }}
                    >
                        <LogOut className="w-4 h-4 mr-2" />
                        Log out
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        </>
    );
});
