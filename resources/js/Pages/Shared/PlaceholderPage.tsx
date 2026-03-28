import { Head, Link } from "@inertiajs/react";
import { ArrowRight, Construction, Home, Sparkles } from "lucide-react";

import { getModuleConfig, ModuleId } from "@/config/modules";
import { ManagementWorkspaceShell, SectionCard } from "@/Pages/HRIS/shared";

type PlaceholderPageProps = {
    title: string;
    description: string;
    eyebrow: string;
    breadcrumb: string[];
    moduleId: ModuleId;
};

export default function PlaceholderPage({
    title,
    description,
    eyebrow,
    breadcrumb,
    moduleId,
}: PlaceholderPageProps) {
    const module = getModuleConfig(moduleId);

    return (
        <ManagementWorkspaceShell title={title} description={description} eyebrow={eyebrow} breadcrumb={breadcrumb}>
            <Head title={title} />

            <section className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
                <SectionCard>
                    <div className="flex items-start justify-between gap-4">
                        <div>
                            <p className="text-sm font-medium uppercase tracking-[0.28em] text-amber-600 dark:text-amber-300">Placeholder page</p>
                            <h2 className="mt-3 text-2xl font-semibold text-slate-950 dark:text-white">{title}</h2>
                            <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-700 dark:text-slate-300">
                                This route is now active and aligned with the selected module. It uses the shared workspace shell so the team can build the final screen without reworking navigation or layout later.
                            </p>
                        </div>
                        <div className="rounded-3xl border border-amber-400/20 bg-amber-400/10 p-4 text-amber-700 dark:text-amber-200">
                            <Construction className="h-6 w-6" />
                        </div>
                    </div>

                    <div className="mt-6 grid gap-4 md:grid-cols-2">
                        <div className="rounded-2xl border border-slate-200/70 bg-white/80 p-4 dark:border-white/10 dark:bg-slate-950/40">
                            <p className="text-xs uppercase tracking-[0.24em] text-slate-500">Current module</p>
                            <p className="mt-3 text-lg font-semibold text-slate-950 dark:text-white">{module.label}</p>
                            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{module.description}</p>
                        </div>
                        <div className="rounded-2xl border border-slate-200/70 bg-white/80 p-4 dark:border-white/10 dark:bg-slate-950/40">
                            <p className="text-xs uppercase tracking-[0.24em] text-slate-500">Ready for build-out</p>
                            <p className="mt-3 text-lg font-semibold text-slate-950 dark:text-white">Layout and route are in place</p>
                            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">You can now implement business logic here without touching the sidebar or route wiring.</p>
                        </div>
                    </div>
                </SectionCard>

                <SectionCard className="flex h-full flex-col justify-between">
                    <div>
                        <div className="flex items-center gap-3">
                            <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
                                <Sparkles className="h-5 w-5 text-emerald-600 dark:text-emerald-300" />
                            </div>
                            <div>
                                <h2 className="text-xl font-semibold text-slate-950 dark:text-white">Suggested next step</h2>
                                <p className="text-sm text-slate-600 dark:text-slate-400">Continue from the default module landing page or return to the selector.</p>
                            </div>
                        </div>
                        <div className="mt-6 space-y-3">
                            <Link
                                href={module.defaultRoute}
                                className="flex items-center justify-between rounded-2xl border border-slate-200/70 bg-white/80 px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-white hover:text-slate-950 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white"
                            >
                                Open {module.label} default page
                                <ArrowRight className="h-4 w-4" />
                            </Link>
                            <Link
                                href="/"
                                className="flex items-center justify-between rounded-2xl border border-slate-200/70 bg-white/80 px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-white hover:text-slate-950 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white"
                            >
                                Return to homepage selector
                                <Home className="h-4 w-4" />
                            </Link>
                        </div>
                    </div>
                </SectionCard>
            </section>
        </ManagementWorkspaceShell>
    );
}
