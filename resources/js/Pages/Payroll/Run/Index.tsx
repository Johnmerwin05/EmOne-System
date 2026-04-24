// @ts-nocheck
import { Head, router, usePage } from "@inertiajs/react";
import {
    BadgeDollarSign,
    FileSpreadsheet,
    ReceiptText,
    RefreshCcw,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/Components/ui/button";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/Components/ui/select";
import {
    createPayrollRequestToken,
    isActivePayrollProcess,
    normalizePayrollProgress,
} from "@/lib/payroll-realtime";
import { toast } from "@/lib/toast";
import { ManagementWorkspaceShell, SectionCard } from "@/Pages/HRIS/shared";
import {
    fetchPayrollProgress,
    processPayroll,
} from "@/services/payroll";

export default function PayrollRunIndex({
    dtr_batches = [],
    recent_runs = [],
    current_progress = null,
    stats = {},
}) {
    const { props } = usePage();
    const [selectedBatchId, setSelectedBatchId] = useState(
        dtr_batches[0]?.id ? String(dtr_batches[0].id) : "",
    );
    const [runs, setRuns] = useState(recent_runs);
    const [progress, setProgress] = useState(() =>
        normalizePayrollProgress(current_progress),
    );
    const [submitting, setSubmitting] = useState(false);
    const progressRef = useRef(normalizePayrollProgress(current_progress));
    const isSubmittingRef = useRef(false);
    const userId = Number(props?.auth?.user?.id ?? 0);

    const refreshRecentRuns = useCallback(() => {
        router.reload({
            only: ["recent_runs", "stats"],
            preserveScroll: true,
            preserveState: true,
            onSuccess: (page) => {
                setRuns(page.props.recent_runs ?? []);
            },
        });
    }, []);

    const clearProgressState = useCallback(() => {
        progressRef.current = null;
        setProgress(null);
        setSubmitting(false);
        isSubmittingRef.current = false;
    }, []);

    const applyProgressState = useCallback(
        (payload) => {
            const nextState = normalizePayrollProgress(payload);

            if (!nextState || nextState.finished) {
                clearProgressState();
                return;
            }

            progressRef.current = nextState;
            setProgress(nextState);
            setSubmitting(isActivePayrollProcess(nextState));
            isSubmittingRef.current = isActivePayrollProcess(nextState);
        },
        [clearProgressState],
    );

    useEffect(() => {
        const normalized = normalizePayrollProgress(current_progress);
        progressRef.current = normalized;
        setProgress(normalized);
        setSubmitting(isActivePayrollProcess(normalized));
        isSubmittingRef.current = isActivePayrollProcess(normalized);
    }, [current_progress]);

    useEffect(() => {
        if (!userId) {
            return;
        }

        let cancelled = false;
        const sync = async () => {
            const response = await fetchPayrollProgress();

            if (cancelled) {
                return;
            }

            const serverState = normalizePayrollProgress(
                response?.data?.data ?? null,
            );
            const localState = progressRef.current;

            if (!serverState) {
                if (!localState) {
                    clearProgressState();
                }

                return;
            }

            if (
                localState?.request_token &&
                serverState.request_token &&
                serverState.request_token !== localState.request_token
            ) {
                return;
            }

            applyProgressState(serverState);
        };

        void sync().catch(() => {
            if (!cancelled) {
                clearProgressState();
            }
        });

        const channel = window.Echo?.private(`payroll.${userId}`);

        channel?.listen(".PayrollProgressUpdated", (event) => {
            if (Number(event?.user_id ?? 0) !== userId) {
                return;
            }

            const currentProcess = progressRef.current;

            if (
                currentProcess?.request_token &&
                event?.request_token &&
                event.request_token !== currentProcess.request_token
            ) {
                return;
            }

            applyProgressState(event);
        });

        channel?.listen(".PayrollCompleted", async (event) => {
            if (Number(event?.user_id ?? 0) !== userId) {
                return;
            }

            const currentProcess = progressRef.current;

            if (
                currentProcess?.request_token &&
                event?.request_token &&
                event.request_token !== currentProcess.request_token
            ) {
                return;
            }

            const normalized = normalizePayrollProgress(event);

            if (!normalized) {
                return;
            }

            if (normalized?.failed) {
                toast.error("Payroll processing failed", {
                    description:
                        normalized?.message ||
                        "The payroll run could not be completed.",
                });

                clearProgressState();
                return;
            }

            toast.success("Payroll processing complete", {
                description:
                    normalized?.message ||
                    "The payroll run finished and payslips are ready.",
            });

            refreshRecentRuns();
            clearProgressState();
        });

        const handleFocusSync = () => {
            if (document.visibilityState === "hidden") {
                return;
            }

            void sync().catch(() => {});
        };

        const connection = window.Echo?.connector?.pusher?.connection;
        const reconnectHandler = () => {
            void sync().catch(() => {});
        };

        window.addEventListener("focus", handleFocusSync);
        document.addEventListener("visibilitychange", handleFocusSync);
        connection?.bind?.("connected", reconnectHandler);

        return () => {
            cancelled = true;
            window.removeEventListener("focus", handleFocusSync);
            document.removeEventListener("visibilitychange", handleFocusSync);
            connection?.unbind?.("connected", reconnectHandler);
            channel?.stopListening(".PayrollProgressUpdated");
            channel?.stopListening(".PayrollCompleted");
        };
    }, [applyProgressState, clearProgressState, refreshRecentRuns, userId]);

    async function handleProcess() {
        if (
            !selectedBatchId ||
            isSubmittingRef.current ||
            submitting ||
            isActivePayrollProcess(progressRef.current)
        ) {
            return;
        }

        const requestToken = createPayrollRequestToken();

        try {
            isSubmittingRef.current = true;
            setSubmitting(true);
            const optimistic = {
                request_token: requestToken,
                dtr_report_id: Number(selectedBatchId),
                batch_name:
                    dtr_batches.find(
                        (batch) => Number(batch.id) === Number(selectedBatchId),
                    )?.batch_name ?? null,
                percentage: 0,
                finished: false,
                failed: false,
                status: "queued",
                message: "Adding payroll processing to the queue.",
            };
            progressRef.current = optimistic;
            setProgress(optimistic);

            const response = await processPayroll({
                generated_dtr_report_id: Number(selectedBatchId),
                request_token: requestToken,
            });

            applyProgressState(response?.data?.data ?? optimistic);

            toast.success("Payroll queued", {
                description:
                    "Processing started in the background. This page will update in real time.",
            });
        } catch (error) {
            clearProgressState();
            toast.error("Unable to start payroll", {
                description:
                    Array.isArray(error?.response?.data?.errors?.payroll_process)
                        ? error.response.data.errors.payroll_process.join(" ")
                        : error?.response?.data?.message ||
                    "Please review the selected DTR batch and try again.",
            });
        }
    }

    return (
        <ManagementWorkspaceShell
            title="Payroll Run"
            description="Select a calculated DTR batch, run payroll using the stored attendance output, and monitor processing in real time."
            eyebrow="Payroll workspace"
            breadcrumb={["Payroll", "Payroll Run"]}
        >
            <Head title="Payroll Run" />

            <section className="grid gap-4 xl:grid-cols-3">
                <SectionCard>
                    <p className="text-sm text-slate-400">
                        Available DTR batches
                    </p>
                    <p className="mt-3 text-3xl font-semibold text-slate-950 dark:text-white">
                        {dtr_batches.length}
                    </p>
                </SectionCard>
                <SectionCard>
                    <p className="text-sm text-slate-400">Payroll runs</p>
                    <p className="mt-3 text-3xl font-semibold text-slate-950 dark:text-white">
                        {stats?.runs ?? runs.length}
                    </p>
                </SectionCard>
                <SectionCard>
                    <p className="text-sm text-slate-400">Generated payslips</p>
                    <p className="mt-3 text-3xl font-semibold text-slate-950 dark:text-white">
                        {stats?.payslips ?? 0}
                    </p>
                </SectionCard>
            </section>

            <section className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
                <SectionCard>
                    <div className="flex items-start justify-between gap-4">
                        <div>
                            <p className="text-sm font-medium uppercase tracking-[0.24em] text-emerald-600 dark:text-emerald-300">
                                Payroll processing
                            </p>
                            <h2 className="mt-3 text-2xl font-semibold text-slate-950 dark:text-white">
                                Process from DTR batch
                            </h2>
                            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                                Payroll reads the selected generated DTR batch,
                                computes earnings from the stored attendance
                                output, applies configured deductions, and
                                creates payslips per employee.
                            </p>
                        </div>
                        <div className="p-3 border rounded-2xl border-emerald-300/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200">
                            <BadgeDollarSign className="w-5 h-5" />
                        </div>
                    </div>

                    <div className="grid gap-4 mt-6">
                        <label className="grid gap-2 text-sm text-slate-700 dark:text-slate-300">
                            <span>DTR batch number</span>
                            <Select
                                value={selectedBatchId}
                                onValueChange={setSelectedBatchId}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Select calculated DTR batch" />
                                </SelectTrigger>
                                <SelectContent>
                                    {dtr_batches.map((batch) => (
                                        <SelectItem
                                            key={batch.id}
                                            value={String(batch.id)}
                                        >
                                            {batch.batch_name}{" "}
                                            {batch.period_label
                                                ? `• ${batch.period_label}`
                                                : ""}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </label>
                    </div>

                    <div className="flex flex-wrap gap-3 mt-6">
                        <Button
                            type="button"
                            onClick={() => void handleProcess()}
                            disabled={!selectedBatchId || submitting}
                            className="px-5 text-white h-11 rounded-2xl bg-emerald-500 hover:bg-emerald-400"
                        >
                            <RefreshCcw
                                className={submitting ? "animate-spin" : ""}
                            />
                            {submitting
                                ? `Processing ${progress?.percentage ?? 0}%`
                                : "Process Payroll"}
                        </Button>
                    </div>
                </SectionCard>

                <SectionCard className="flex flex-col h-full">
                    <div className="flex items-start justify-between gap-4">
                        <div>
                            <h2 className="text-xl font-semibold text-slate-950 dark:text-white">
                                Recent payroll runs
                            </h2>
                            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                                Completed runs are stored with totals and linked
                                payslips.
                            </p>
                        </div>
                        <div className="p-3 border rounded-2xl border-white/10 bg-white/5 text-sky-300">
                            <FileSpreadsheet className="w-5 h-5" />
                        </div>
                    </div>

                    <div className="app-scrollbar mt-6 max-h-[34rem] space-y-3 overflow-y-auto pr-1">
                        {runs.length === 0 ? (
                            <div className="px-4 py-8 text-sm text-center border border-dashed rounded-2xl border-white/10 text-slate-400">
                                Payroll runs will appear here after your first
                                processed batch.
                            </div>
                        ) : (
                            runs.map((run) => (
                                <div
                                    key={run.id}
                                    className="p-4 border rounded-2xl border-slate-200/70 bg-white/70 dark:border-white/10 dark:bg-white/5"
                                >
                                    <div className="flex items-start justify-between gap-4">
                                        <div>
                                            <p className="font-semibold text-slate-950 dark:text-white">
                                                {run.run_number}
                                            </p>
                                            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                                                {run.batch_name}
                                            </p>
                                            <p className="mt-1 text-xs uppercase tracking-[0.2em] text-slate-500">
                                                {run.period_start} to{" "}
                                                {run.period_end}
                                            </p>
                                        </div>
                                        <div className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-emerald-600 dark:text-emerald-300">
                                            {run.status}
                                        </div>
                                    </div>
                                    <div className="grid gap-3 mt-4 md:grid-cols-3">
                                        <Stat
                                            label="Gross"
                                            value={formatCurrency(
                                                run.gross_pay_total,
                                            )}
                                        />
                                        <Stat
                                            label="Deductions"
                                            value={formatCurrency(
                                                run.deductions_total,
                                            )}
                                        />
                                        <Stat
                                            label="Net"
                                            value={formatCurrency(
                                                run.net_pay_total,
                                            )}
                                        />
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </SectionCard>
            </section>

            <section className="grid gap-4 md:grid-cols-3">
                <SectionCard>
                    <div className="flex items-center gap-3">
                        <ReceiptText className="w-5 h-5 text-emerald-500" />
                        <div>
                            <p className="font-medium text-slate-950 dark:text-white">
                                Payslip generation
                            </p>
                            <p className="text-sm text-slate-600 dark:text-slate-400">
                                Each processed employee record produces a
                                payslip payload automatically.
                            </p>
                        </div>
                    </div>
                </SectionCard>
                <SectionCard>
                    <p className="font-medium text-slate-950 dark:text-white">
                        Redis queue
                    </p>
                    <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                        Payroll runs use the same Redis job pipeline as DTR
                        processing so progress and retries behave consistently.
                    </p>
                </SectionCard>
                <SectionCard>
                    <p className="font-medium text-slate-950 dark:text-white">
                        Reverb updates
                    </p>
                    <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                        Processing status is broadcast on a private payroll
                        channel for the signed-in user.
                    </p>
                </SectionCard>
            </section>
        </ManagementWorkspaceShell>
    );
}

function Stat({ label, value }) {
    return (
        <div className="px-4 py-3 text-white border rounded-2xl border-white/10 bg-slate-950/70">
            <p className="text-xs uppercase tracking-[0.2em] text-slate-400">
                {label}
            </p>
            <p className="mt-2 text-lg font-semibold">{value}</p>
        </div>
    );
}

function formatCurrency(value) {
    return new Intl.NumberFormat("en-PH", {
        style: "currency",
        currency: "PHP",
    }).format(Number(value || 0));
}
