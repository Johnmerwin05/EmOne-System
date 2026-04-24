// @ts-nocheck
import { Head } from "@inertiajs/react";
import { FileText, Search } from "lucide-react";
import { useMemo, useState } from "react";

import { GeneratedPayslipsPanel } from "@/Components/generated-payslips-panel";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/Components/ui/select";
import { ManagementWorkspaceShell, SectionCard } from "@/Pages/HRIS/shared";

const ALL_VALUE = "__all__";

export default function PayrollPayslipsIndex({
    payslips = [],
    runs = [],
    selectedPayslipId = null,
}) {
    const [search, setSearch] = useState("");
    const [runId, setRunId] = useState(ALL_VALUE);

    const filteredPayslips = useMemo(() => {
        const term = search.trim().toLowerCase();

        return payslips.filter((payslip) => {
            const matchesRun =
                runId === ALL_VALUE ||
                Number(payslip.run?.id) === Number(runId);
            const matchesTerm =
                term === "" ||
                String(payslip.payslip_number ?? "")
                    .toLowerCase()
                    .includes(term) ||
                String(payslip.employee?.employee_code ?? "")
                    .toLowerCase()
                    .includes(term) ||
                String(payslip.employee?.full_name ?? "")
                    .toLowerCase()
                    .includes(term);

            return matchesRun && matchesTerm;
        });
    }, [payslips, runId, search]);

    return (
        <ManagementWorkspaceShell
            title="Payroll Payslips"
            description="Review generated payslips, open full employee previews, and print or save the detailed document as PDF."
            eyebrow="Payroll workspace"
            breadcrumb={["Payroll", "Payslips"]}
        >
            <Head title="Payroll Payslips" />

            <section className="grid gap-4 md:grid-cols-3">
                <SectionCard>
                    <p className="text-sm text-slate-400">Available payslips</p>
                    <p className="mt-3 text-3xl font-semibold text-slate-950 dark:text-white">
                        {payslips.length}
                    </p>
                </SectionCard>
                <SectionCard>
                    <p className="text-sm text-slate-400">Payroll runs</p>
                    <p className="mt-3 text-3xl font-semibold text-slate-950 dark:text-white">
                        {runs.length}
                    </p>
                </SectionCard>
                <SectionCard>
                    <p className="text-sm text-slate-400">Visible results</p>
                    <p className="mt-3 text-3xl font-semibold text-slate-950 dark:text-white">
                        {filteredPayslips.length}
                    </p>
                </SectionCard>
            </section>

            <SectionCard>
                <div className="grid gap-4 md:grid-cols-[1fr_18rem]">
                    <label className="grid gap-2 text-sm text-slate-700 dark:text-slate-300">
                        <span>Search</span>
                        <div className="flex h-11 items-center gap-2 rounded-2xl border border-slate-200/70 bg-white px-3 dark:border-white/10 dark:bg-white/5">
                            <Search className="h-4 w-4 text-slate-400" />
                            <input
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                                placeholder="Search by employee or payslip number"
                                className="w-full bg-transparent text-sm outline-none"
                            />
                        </div>
                    </label>
                    <label className="grid gap-2 text-sm text-slate-700 dark:text-slate-300">
                        <span>Payroll run</span>
                        <Select value={runId} onValueChange={setRunId}>
                            <SelectTrigger>
                                <SelectValue placeholder="All payroll runs" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value={ALL_VALUE}>All payroll runs</SelectItem>
                                {runs.map((run) => (
                                    <SelectItem key={run.id} value={String(run.id)}>
                                        {run.run_number}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </label>
                </div>
            </SectionCard>

            <GeneratedPayslipsPanel
                title="Generated payslips"
                description="Detailed payroll documents grouped by run and employee"
                payslips={filteredPayslips}
                emptyMessage="No payslips matched the selected filters."
                highlightedPayslipId={selectedPayslipId}
                source="payroll"
                className="min-h-[28rem]"
                contentClassName="min-h-0"
                itemsClassName="max-h-[60vh] overflow-y-auto pr-1"
            />

            <SectionCard>
                <div className="flex items-start justify-between gap-4">
                    <div>
                        <p className="text-sm font-medium uppercase tracking-[0.24em] text-emerald-600 dark:text-emerald-300">
                            Payslip output
                        </p>
                        <h2 className="mt-3 text-2xl font-semibold text-slate-950 dark:text-white">
                            Employee-ready payroll document
                        </h2>
                        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                            Open a payslip to review the complete pay summary,
                            rate basis, attendance totals, and a print-friendly
                            layout suitable for saving as PDF.
                        </p>
                    </div>
                    <div className="rounded-2xl border border-emerald-300/30 bg-emerald-500/10 p-3 text-emerald-700 dark:text-emerald-200">
                        <FileText className="h-5 w-5" />
                    </div>
                </div>
            </SectionCard>
        </ManagementWorkspaceShell>
    );
}
