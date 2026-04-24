// @ts-nocheck
import { Head } from "@inertiajs/react";
import { ReceiptText, RefreshCcw, Search, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { GeneratedPayslipsPanel } from "@/Components/generated-payslips-panel";
import { Button } from "@/Components/ui/button";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/Components/ui/select";
import { toast } from "@/lib/toast";
import { PortalLeaveWorkspaceShell } from "@/Pages/Portal/LeaveRequest/shared";
import { SectionCard } from "@/Pages/HRIS/shared";
import { fetchPortalPayslips } from "@/services/payroll";

const ALL_VALUE = "__all__";

export default function PortalPayslipsIndex({
    filters,
    filterOptions,
    payslips,
    selectedPayslipId,
}) {
    const [search, setSearch] = useState(filters?.search ?? "");
    const [runId, setRunId] = useState(
        filters?.payroll_run_id ? String(filters.payroll_run_id) : ALL_VALUE,
    );
    const [items, setItems] = useState(payslips ?? []);
    const [loading, setLoading] = useState(false);

    const selectedRunLabel = useMemo(() => {
        const match = (filterOptions?.runs ?? []).find(
            (run) => Number(run.id) === Number(runId),
        );

        return match?.label ?? "All payroll runs";
    }, [filterOptions?.runs, runId]);

    const loadPayslips = useCallback(async () => {
        try {
            setLoading(true);
            const response = await fetchPortalPayslips({
                search: search.trim() || undefined,
                payroll_run_id: runId === ALL_VALUE ? undefined : Number(runId),
                limit: 20,
            });

            setItems(response.data ?? []);
        } catch {
            toast.error("Unable to load payslips", {
                description:
                    "The portal payslip list could not be refreshed right now.",
            });
        } finally {
            setLoading(false);
        }
    }, [runId, search]);

    useEffect(() => {
        void loadPayslips();
    }, [loadPayslips]);

    return (
        <PortalLeaveWorkspaceShell
            title="Payslips"
            description="Review your released payroll documents, open the detailed preview, and print or save each payslip as PDF."
            breadcrumb={["Portal", "Payslips"]}
        >
            <Head title="Portal Payslips" />

            <section className="grid gap-4 md:grid-cols-2">
                <SectionCard>
                    <div className="flex items-center justify-between gap-4">
                        <div>
                            <p className="text-sm text-slate-400">Visible payslips</p>
                            <p className="mt-3 text-3xl font-semibold text-foreground">
                                {items.length}
                            </p>
                            <p className="mt-2 text-sm text-slate-400">
                                {selectedRunLabel}
                            </p>
                        </div>
                        <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
                            <ReceiptText className="h-5 w-5 text-emerald-300" />
                        </div>
                    </div>
                </SectionCard>

                <SectionCard>
                    <div className="flex items-center justify-between gap-4">
                        <div>
                            <p className="text-sm text-slate-400">Access scope</p>
                            <p className="mt-3 text-3xl font-semibold text-foreground">
                                {filterOptions?.can_view_all
                                    ? "All payslips"
                                    : "My payslips"}
                            </p>
                            <p className="mt-2 text-sm text-slate-400">
                                {filterOptions?.can_view_all
                                    ? "Admin access shows all employee payslips."
                                    : "Portal access is limited to your own payroll documents."}
                            </p>
                        </div>
                        <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
                            <ShieldCheck className="h-5 w-5 text-emerald-300" />
                        </div>
                    </div>
                </SectionCard>
            </section>

            <SectionCard>
                <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                    <div>
                        <p className="text-sm font-medium uppercase tracking-[0.24em] text-emerald-600 dark:text-emerald-300">
                            Payslip filters
                        </p>
                        <h2 className="mt-3 text-2xl font-semibold text-slate-950 dark:text-white">
                            Filter released payslips
                        </h2>
                        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                            Search your payslips and narrow the list by payroll run.
                        </p>
                    </div>

                    <div className="flex flex-wrap gap-3">
                        <div className="flex h-11 min-w-[260px] items-center gap-2 rounded-2xl border border-slate-200/70 bg-white px-3 dark:border-white/10 dark:bg-white/5">
                            <Search className="h-4 w-4 text-slate-400" />
                            <input
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                                placeholder="Search by employee or payslip number"
                                className="w-full bg-transparent text-sm outline-none"
                            />
                        </div>

                        <div className="min-w-[240px]">
                            <Select value={runId} onValueChange={setRunId}>
                                <SelectTrigger>
                                    <SelectValue placeholder="All payroll runs" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value={ALL_VALUE}>
                                        All payroll runs
                                    </SelectItem>
                                    {(filterOptions?.runs ?? []).map((run) => (
                                        <SelectItem
                                            key={run.id}
                                            value={String(run.id)}
                                        >
                                            {run.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => void loadPayslips()}
                            disabled={loading}
                            className="h-11 rounded-2xl border-white/10 bg-white/5 px-5 text-slate-700 hover:bg-white hover:text-slate-950 dark:text-white dark:hover:bg-white/10 dark:hover:text-white"
                        >
                            <RefreshCcw className={loading ? "animate-spin" : ""} />
                            Refresh
                        </Button>
                    </div>
                </div>
            </SectionCard>

            <GeneratedPayslipsPanel
                title="Released payslips"
                description={
                    filterOptions?.can_view_all
                        ? "All employee payroll documents available in the portal"
                        : "Payroll documents available to your portal account"
                }
                payslips={items}
                emptyMessage="No payslips matched the selected filters."
                highlightedPayslipId={selectedPayslipId}
                source="portal"
                className="min-h-[28rem]"
                contentClassName="min-h-0"
                itemsClassName="max-h-[60vh] overflow-y-auto pr-1"
            />
        </PortalLeaveWorkspaceShell>
    );
}
