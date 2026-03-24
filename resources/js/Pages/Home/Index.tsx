// @ts-nocheck
import * as React from "react";
import { Head, Link, usePage } from "@inertiajs/react";
import { ArrowRight, Compass, LayoutGrid, LogOut } from "lucide-react";

import { Avatar, AvatarFallback } from "@/Components/ui/avatar";
import { getStoredModuleId, moduleConfigs, setStoredModuleId } from "@/config/modules";
import { cn } from "@/lib/utils";

export default function HomeIndex() {
    const { props } = usePage();
    const user = props.auth?.user;
    const [selectedModule, setSelectedModule] = React.useState(() => getStoredModuleId());

    const initials =
        user?.name
            ?.split(" ")
            ?.map((part: string) => part[0])
            ?.join("")
            ?.slice(0, 2)
            ?.toUpperCase() || "EM";

    React.useEffect(() => {
        setSelectedModule(getStoredModuleId());
    }, []);

    return (
        <>
            <Head title="Homepage" />

            <div className="relative min-h-screen overflow-hidden bg-slate-950 text-white">
                <div className="app-theme-shell">
                    <div className="app-theme-glow" />
                    <div className="app-theme-grid" />
                </div>

                <div className="relative z-10 flex min-h-screen flex-col">
                    <header className="border-b border-white/10 bg-slate-950/60 backdrop-blur-xl">
                        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
                            <div className="flex items-center gap-3">
                                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-400/20 bg-emerald-400/10 text-emerald-300">
                                    <LayoutGrid className="h-5 w-5" />
                                </div>
                                <div>
                                    <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-emerald-300/90">EmOne System</p>
                                    <h1 className="mt-1 text-lg font-semibold text-white sm:text-xl">Homepage Module Selector</h1>
                                </div>
                            </div>

                            <div className="flex items-center gap-3">
                                <div className="hidden items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-3 py-2.5 md:flex">
                                    <Avatar className="h-10 w-10 rounded-xl">
                                        <AvatarFallback className="rounded-xl bg-emerald-400/15 text-xs font-semibold text-emerald-200">
                                            {initials}
                                        </AvatarFallback>
                                    </Avatar>
                                    <div>
                                        <p className="text-sm font-semibold text-white">{user?.name ?? "EmOne User"}</p>
                                        <p className="text-xs text-slate-400">{user?.email ?? "user@emone.system"}</p>
                                    </div>
                                </div>
                                <Link
                                    href={route("logout")}
                                    method="post"
                                    as="button"
                                    className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:bg-white/10 hover:text-white"
                                >
                                    <LogOut className="h-4 w-4" />
                                    Log out
                                </Link>
                            </div>
                        </div>
                    </header>

                    <main className="flex-1 px-4 py-8 sm:px-6 lg:px-8">
                        <div className="mx-auto flex w-full max-w-7xl flex-col gap-8">
                            <section className="rounded-[2rem] border border-white/10 bg-white/[0.04] p-6 shadow-2xl backdrop-blur-xl sm:p-8">
                                <div className="grid gap-8 xl:grid-cols-[1.1fr_0.9fr] xl:items-end">
                                    <div>
                                        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.25em] text-emerald-200">
                                            <Compass className="h-3.5 w-3.5" />
                                            Centralized navigation
                                        </div>
                                        <h2 className="mt-5 max-w-3xl text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                                            Choose a workspace and jump straight into the right module.
                                        </h2>
                                        <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-300 sm:text-base">
                                            Each module below stores the current selection, redirects to its default page, and keeps the sidebar aligned to that workspace as you move through the app.
                                        </p>
                                    </div>

                                    <div className="rounded-3xl border border-white/10 bg-slate-950/50 p-5">
                                        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-sky-300">Current preference</p>
                                        <p className="mt-3 text-2xl font-semibold text-white">
                                            {moduleConfigs.find((module) => module.id === selectedModule)?.label ?? "Portal"}
                                        </p>
                                        <p className="mt-2 text-sm text-slate-400">
                                            The most recently selected module is highlighted below and reused to keep navigation consistent.
                                        </p>
                                    </div>
                                </div>
                            </section>

                            <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                                {moduleConfigs.map((module) => {
                                    const Icon = module.icon;
                                    const isSelected = selectedModule === module.id;

                                    return (
                                        <Link
                                            key={module.id}
                                            href={module.defaultRoute}
                                            onClick={() => {
                                                setStoredModuleId(module.id);
                                                setSelectedModule(module.id);
                                            }}
                                            className={cn(
                                                "group rounded-[2rem] border border-white/10 bg-white/[0.04] p-5 shadow-xl backdrop-blur-xl transition duration-200 hover:-translate-y-1 hover:border-emerald-400/30 hover:bg-white/[0.07] hover:shadow-2xl",
                                                isSelected && "border-emerald-400/30 bg-emerald-400/10 shadow-emerald-950/30",
                                            )}
                                        >
                                            <div className="flex items-start justify-between gap-4">
                                                <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-slate-950/50 text-emerald-300 transition group-hover:border-emerald-400/20 group-hover:bg-emerald-400/10">
                                                    <Icon className="h-6 w-6" />
                                                </div>
                                                <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-slate-300">
                                                    Open
                                                    <ArrowRight className="h-3.5 w-3.5" />
                                                </div>
                                            </div>

                                            <div className="mt-6">
                                                <h3 className="text-xl font-semibold text-white">{module.label}</h3>
                                                <p className="mt-3 text-sm leading-7 text-slate-300">{module.description}</p>
                                            </div>
                                        </Link>
                                    );
                                })}
                            </section>
                        </div>
                    </main>
                </div>
            </div>
        </>
    );
}
