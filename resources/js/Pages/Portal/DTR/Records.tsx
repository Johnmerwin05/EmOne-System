// @ts-nocheck
import { Head } from "@inertiajs/react";
import { FileSpreadsheet, RefreshCcw, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { GeneratedDtrReportsPanel } from "@/Components/generated-dtr-reports-panel";
import { Button } from "@/Components/ui/button";
import { SectionCard } from "@/Pages/HRIS/shared";
import { PortalLeaveWorkspaceShell } from "@/Pages/Portal/LeaveRequest/shared";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/Components/ui/select";
import { useUserRealtime } from "@/lib/realtime";
import { toast } from "@/lib/toast";
import { fetchPortalAttendanceReports } from "@/services/attendance-management";

const ALL_MONTHS = "__all_months__";

export default function PortalDtrRecords({
    filters,
    filterOptions,
    generatedReports,
    selectedReportId,
}) {
    const [reportFilters, setReportFilters] = useState({
        month: filters?.month || "",
        cutoff: filters?.cutoff || "all",
    });
    const [reports, setReports] = useState(generatedReports ?? []);
    const [loading, setLoading] = useState(false);

    const cutoffLabel = useMemo(() => {
        const matchingCutoff = (filterOptions?.cutoffs ?? []).find(
            (item) => item.value === reportFilters.cutoff,
        );

        return matchingCutoff?.label ?? "All cutoffs";
    }, [filterOptions?.cutoffs, reportFilters.cutoff]);

    const selectedMonthLabel = useMemo(() => {
        const matchingMonth = (filterOptions?.months ?? []).find(
            (item) => item.value === reportFilters.month,
        );

        return matchingMonth?.label ?? "All months";
    }, [filterOptions?.months, reportFilters.month]);

    const loadReports = useCallback(async () => {
        try {
            setLoading(true);
            const response = await fetchPortalAttendanceReports(reportFilters);

            setReports(response.data);
        } catch {
            toast.error("Unable to load DTR records", {
                description:
                    "The generated DTR list could not be refreshed right now.",
            });
        } finally {
            setLoading(false);
        }
    }, [reportFilters]);

    useEffect(() => {
        void loadReports();
    }, [loadReports]);

    useUserRealtime(
        useCallback((event) => {
            if (event.type !== "portal.attendance.reports.changed") {
                return;
            }

            void loadReports();
        }, [loadReports]),
        true,
    );

    return (
        <PortalLeaveWorkspaceShell
            title="DTR Records"
            description="Review generated DTR outputs with month and cutoff filters in a dedicated portal workspace."
            breadcrumb={["Portal", "DTR"]}
        >
            <Head title="Portal DTR" />

            <section className="grid gap-4 md:grid-cols-2">
                <SectionCard>
                    <div className="flex items-center justify-between gap-4">
                        <div>
                            <p className="text-sm text-slate-400">
                                Visible generated DTRs
                            </p>
                            <p className="mt-3 text-3xl font-semibold text-foreground">
                                {reports.length}
                            </p>
                            <p className="mt-2 text-sm text-slate-400">
                                {selectedMonthLabel} • {cutoffLabel}
                            </p>
                        </div>
                        <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
                            <FileSpreadsheet className="h-5 w-5 text-emerald-300" />
                        </div>
                    </div>
                </SectionCard>

                <SectionCard>
                    <div className="flex items-center justify-between gap-4">
                        <div>
                            <p className="text-sm text-slate-400">
                                Access scope
                            </p>
                            <p className="mt-3 text-3xl font-semibold text-foreground">
                                {filterOptions?.can_view_all
                                    ? "All DTRs"
                                    : "My DTRs"}
                            </p>
                            <p className="mt-2 text-sm text-slate-400">
                                {filterOptions?.can_view_all
                                    ? "Admin access shows all generated attendance DTRs."
                                    : "Employee access is limited to your generated DTR records."}
                            </p>
                        </div>
                        <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
                            <ShieldCheck className="h-5 w-5 text-emerald-300" />
                        </div>
                    </div>
                </SectionCard>
            </section>

            <section className="grid gap-6">
                <SectionCard>
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                        <div>
                            <p className="text-sm font-medium uppercase tracking-[0.24em] text-emerald-600 dark:text-emerald-300">
                                DTR filters
                            </p>
                            <h2 className="mt-3 text-2xl font-semibold text-slate-950 dark:text-white">
                                Filter generated DTR records
                            </h2>
                            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                                Narrow the generated DTR list by reference month
                                and payroll cutoff period.
                            </p>
                        </div>

                        <div className="flex flex-wrap gap-3">
                            <div className="min-w-[220px]">
                                <Select
                                    value={reportFilters.month || ALL_MONTHS}
                                    onValueChange={(value) =>
                                        setReportFilters((current) => ({
                                            ...current,
                                            month:
                                                value === ALL_MONTHS
                                                    ? ""
                                                    : value,
                                        }))
                                    }
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="All months" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value={ALL_MONTHS}>
                                            All months
                                        </SelectItem>
                                        {(filterOptions?.months ?? []).map(
                                            (month) => (
                                                <SelectItem
                                                    key={month.value}
                                                    value={month.value}
                                                >
                                                    {month.label}
                                                </SelectItem>
                                            ),
                                        )}
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="min-w-[220px]">
                                <Select
                                    value={reportFilters.cutoff}
                                    onValueChange={(value) =>
                                        setReportFilters((current) => ({
                                            ...current,
                                            cutoff: value,
                                        }))
                                    }
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="All cutoffs" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {(filterOptions?.cutoffs ?? []).map(
                                            (cutoff) => (
                                                <SelectItem
                                                    key={cutoff.value}
                                                    value={cutoff.value}
                                                >
                                                    {cutoff.label}
                                                </SelectItem>
                                            ),
                                        )}
                                    </SelectContent>
                                </Select>
                            </div>

                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => void loadReports()}
                                disabled={loading}
                                className="h-11 rounded-2xl border-white/10 bg-white/5 px-5 text-slate-700 hover:bg-white hover:text-slate-950 dark:text-white dark:hover:bg-white/10 dark:hover:text-white"
                            >
                                <RefreshCcw
                                    className={loading ? "animate-spin" : ""}
                                />
                                Refresh
                            </Button>
                        </div>
                    </div>
                </SectionCard>

                <GeneratedDtrReportsPanel
                    title="Generated DTR records"
                    description={
                        filterOptions?.can_view_all
                            ? "All generated DTRs available in the system"
                            : "Generated DTRs shared with your portal account"
                    }
                    reports={reports}
                    emptyMessage="No generated DTR records matched the selected filters."
                    highlightedReportId={selectedReportId}
                    reportSource="portal"
                    className="min-h-[28rem]"
                    contentClassName="min-h-0"
                    reportsClassName="max-h-[60vh] overflow-y-auto pr-1"
                />
            </section>
        </PortalLeaveWorkspaceShell>
    );
}
