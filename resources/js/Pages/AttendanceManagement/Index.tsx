// @ts-nocheck
import { Head, router, usePage } from "@inertiajs/react";
import {
    AlertTriangle,
    ClipboardList,
    FileSpreadsheet,
    RefreshCcw,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
    DtrProcessPercentageLabel,
    isActiveDtrProcess,
} from "@/Components/dtr-process-progress";
import { GeneratedDtrReportsPanel } from "@/Components/generated-dtr-reports-panel";
import { Button } from "@/Components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/Components/ui/dialog";
import { Input } from "@/Components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/Components/ui/select";
import { createRealtimeRequestToken } from "@/lib/dtr-realtime";
import { toast } from "@/lib/toast";
import { ManagementWorkspaceShell, SectionCard } from "@/Pages/HRIS/shared";
import {
    fetchAttendanceManagementDtrProgress,
    generateAttendanceManagementDtr,
    recalculateAttendanceManagementDtr,
} from "@/services/attendance-management";

const ALL_VALUE = "__all__";
const currentMonth = new Date();

export default function AttendanceManagementIndex({
    options,
    recentReports = [],
    currentProgress = null,
}) {
    const { props } = usePage();
    const userId = Number(props?.auth?.user?.id ?? 0);
    const [generationForm, setGenerationForm] = useState({
        scope: "all",
        division: "",
        section: "",
        batch_name: "",
        reference_month:
            options?.default_reference_month ||
            formatMonthValue(
                currentMonth.getFullYear(),
                currentMonth.getMonth() + 1,
            ),
        cutoff: "first_half",
    });
    const [reports, setReports] = useState(recentReports);
    const [generating, setGenerating] = useState(false);
    const [recalculatingReportId, setRecalculatingReportId] = useState<
        number | null
    >(null);
    const [errors, setErrors] = useState<Record<string, string[]>>({});
    const [formError, setFormError] = useState("");
    const [validationIssues, setValidationIssues] = useState<string[]>([]);
    const [validationDialogOpen, setValidationDialogOpen] = useState(false);
    const [activeProcess, setActiveProcess] = useState(() =>
        normalizeDtrProgressPayload(currentProgress),
    );
    const activeProcessRef = useRef(null);
    const isSubmittingRef = useRef(false);

    useEffect(() => {
        const normalizedProgress = normalizeDtrProgressPayload(currentProgress);

        activeProcessRef.current = normalizedProgress;
        setActiveProcess(normalizedProgress);
        setGenerating(normalizedProgress?.action === "generate");
        setRecalculatingReportId(
            normalizedProgress?.action === "recalculate" &&
                normalizedProgress?.report_id
                ? Number(normalizedProgress.report_id)
                : null,
        );
        isSubmittingRef.current = Boolean(
            normalizedProgress && isActiveDtrProcess(normalizedProgress),
        );
    }, [currentProgress]);

    const availableSections = useMemo(() => {
        if (!generationForm.division) {
            return options?.sections ?? [];
        }

        return (options?.sections ?? []).filter(
            (item) => item.division === generationForm.division,
        );
    }, [generationForm.division, options?.sections]);

    const referenceMonthOptions = useMemo(
        () => options?.reference_month_options ?? [],
        [options?.reference_month_options],
    );
    const calculateProcess =
        activeProcess?.action === "generate" &&
        isActiveDtrProcess(activeProcess)
            ? activeProcess
            : null;

    const setGenerationField = (key, value) => {
        setGenerationForm((current) => ({
            ...current,
            [key]: value,
        }));
        setFormError("");
        setErrors((current) => ({
            ...current,
            [key]: [],
        }));
    };

    const refreshRecentReports = useCallback(() => {
        router.reload({
            only: ["recentReports"],
            preserveScroll: true,
            preserveState: true,
            onSuccess: (page) => {
                setReports(page.props.recentReports ?? []);
            },
        });
    }, []);

    const clearProcessState = useCallback(() => {
        activeProcessRef.current = null;
        setActiveProcess(null);
        setGenerating(false);
        setRecalculatingReportId(null);
        isSubmittingRef.current = false;
    }, []);

    const applyProgressState = useCallback(
        (payload) => {
            const nextState = normalizeDtrProgressPayload(payload);

            if (!nextState || nextState.finished) {
                clearProcessState();
                return;
            }

            activeProcessRef.current = nextState;
            setActiveProcess(nextState);
            setGenerating(nextState.action === "generate");
            setRecalculatingReportId(
                nextState.action === "recalculate" && nextState.report_id
                    ? Number(nextState.report_id)
                    : null,
            );
        },
        [clearProcessState],
    );

    useEffect(() => {
        if (!userId) {
            return;
        }

        let cancelled = false;
        const syncProgress = async () => {
            const response = await fetchAttendanceManagementDtrProgress();

            if (cancelled) {
                return;
            }

            const serverState = normalizeDtrProgressPayload(
                response?.data?.data ?? null,
            );
            const localState = activeProcessRef.current;

            if (!serverState) {
                if (!localState) {
                    clearProcessState();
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

        void syncProgress().catch(() => {
            if (!cancelled) {
                clearProcessState();
            }
        });

        const channel = userId ? window.Echo?.private(`dtr.${userId}`) : null;

        channel?.listen(".DtrProgressUpdated", (event) => {
            if (Number(event?.user_id ?? 0) !== userId) {
                return;
            }

            const currentProcess = activeProcessRef.current;

            if (
                currentProcess?.request_token &&
                event?.request_token &&
                event.request_token !== currentProcess.request_token
            ) {
                return;
            }

            applyProgressState(event);
        });

        channel?.listen(".DtrCompleted", (event) => {
            if (Number(event?.user_id ?? 0) !== userId) {
                return;
            }

            const currentProcess = activeProcessRef.current;

            if (
                currentProcess?.request_token &&
                event?.request_token &&
                event.request_token !== currentProcess.request_token
            ) {
                return;
            }

            const nextState = normalizeDtrProgressPayload(event);

            if (!nextState) {
                return;
            }

            if (nextState.finished) {
                if (nextState.failed) {
                    toast.error("DTR processing failed", {
                        description:
                            nextState.message ||
                            "The DTR request could not be completed.",
                    });
                } else {
                    toast.success(
                        nextState.action === "recalculate"
                            ? "DTR recalculation complete"
                            : "DTR calculation complete",
                        {
                            description:
                                nextState.message ||
                                "The DTR request finished successfully.",
                        },
                    );
                    refreshRecentReports();
                }

                clearProcessState();
                return;
            }
        });

        const handleFocusSync = () => {
            if (document.visibilityState === "hidden") {
                return;
            }

            void syncProgress().catch(() => {});
        };

        const connection = window.Echo?.connector?.pusher?.connection;
        const reconnectHandler = () => {
            void syncProgress().catch(() => {});
        };

        window.addEventListener("focus", handleFocusSync);
        document.addEventListener("visibilitychange", handleFocusSync);
        connection?.bind?.("connected", reconnectHandler);

        return () => {
            cancelled = true;
            window.removeEventListener("focus", handleFocusSync);
            document.removeEventListener("visibilitychange", handleFocusSync);
            connection?.unbind?.("connected", reconnectHandler);
            channel?.stopListening(".DtrProgressUpdated");
            channel?.stopListening(".DtrCompleted");
        };
    }, [applyProgressState, clearProcessState, refreshRecentReports, userId]);

    async function handleCalculate() {
        if (
            isSubmittingRef.current ||
            generating ||
            recalculatingReportId !== null ||
            isActiveDtrProcess(activeProcessRef.current)
        ) {
            return;
        }

        const requestToken = createRealtimeRequestToken();

        try {
            isSubmittingRef.current = true;
            setGenerating(true);
            setFormError("");
            setErrors({});
            setValidationIssues([]);
            const queuedState = {
                action: "generate",
                status: "queued",
                finished: false,
                batch_name: generationForm.batch_name.trim(),
                period_label: null,
                progress_percentage: 0,
                percentage: 0,
                message: "Adding the DTR calculation to the queue.",
                report_id: null,
                request_token: requestToken,
            };
            activeProcessRef.current = queuedState;
            setActiveProcess(queuedState);

            await generateAttendanceManagementDtr({
                ...generationForm,
                batch_name: generationForm.batch_name.trim(),
                request_token: requestToken,
            });

            toast.success("DTR calculation queued", {
                description:
                    "The request is now running in the queue. Progress will update here in real time.",
            });
        } catch (error) {
            const issues = Array.isArray(
                error?.response?.data?.errors?.attendance_validation,
            )
                ? error.response.data.errors.attendance_validation
                : [];
            const fieldErrors = error?.response?.data?.errors || {};

            if (issues.length > 0) {
                setValidationIssues(issues);
                setValidationDialogOpen(true);
            }

            clearProcessState();

            if (error?.response?.status === 422) {
                setErrors(fieldErrors);

                toast.error("Validation failed", {
                    description:
                        issues.length > 0
                            ? "Fix the flagged attendance records before calculating the DTR."
                            : "Please review the highlighted DTR fields.",
                });

                return;
            }

            setFormError("Unable to calculate the DTR right now.");

            toast.error(
                issues.length > 0
                    ? "Validation review needed"
                    : "Calculation failed",
                {
                    description:
                        issues.length > 0
                            ? "Fix the flagged attendance records before calculating the DTR."
                            : Array.isArray(
                                    error?.response?.data?.errors?.dtr_process,
                                )
                              ? error.response.data.errors.dtr_process.join(" ")
                              : "The DTR could not be calculated.",
                },
            );
        }
    }

    async function handleRecalculate(report) {
        if (
            isSubmittingRef.current ||
            generating ||
            recalculatingReportId !== null ||
            isActiveDtrProcess(activeProcessRef.current)
        ) {
            return;
        }

        const requestToken = createRealtimeRequestToken();

        try {
            isSubmittingRef.current = true;
            setRecalculatingReportId(Number(report.id));
            setValidationIssues([]);
            const queuedState = {
                action: "recalculate",
                status: "queued",
                finished: false,
                batch_name: report.batch_name ?? null,
                period_label: report.period_label ?? null,
                progress_percentage: 0,
                percentage: 0,
                message: "Adding the DTR recalculation to the queue.",
                report_id: Number(report.id),
                request_token: requestToken,
            };
            activeProcessRef.current = queuedState;
            setActiveProcess(queuedState);

            await recalculateAttendanceManagementDtr(Number(report.id), {
                request_token: requestToken,
            });

            toast.success("DTR recalculation queued", {
                description:
                    "The saved batch is being recalculated. Progress will update here in real time.",
            });
        } catch (error) {
            const issues = Array.isArray(
                error?.response?.data?.errors?.attendance_validation,
            )
                ? error.response.data.errors.attendance_validation
                : [];

            if (issues.length > 0) {
                setValidationIssues(issues);
                setValidationDialogOpen(true);
            }

            clearProcessState();

            toast.error(
                issues.length > 0
                    ? "Validation review needed"
                    : "Recalculation failed",
                {
                    description:
                        issues.length > 0
                            ? "Fix the flagged attendance records before recalculating the DTR."
                            : Array.isArray(
                                    error?.response?.data?.errors?.dtr_process,
                                )
                              ? error.response.data.errors.dtr_process.join(" ")
                              : error?.response?.data?.errors
                                ? Object.values(error.response.data.errors)
                                      .flat()
                                      .join(" ")
                                : "The DTR could not be recalculated.",
                },
            );
        }
    }

    return (
        <ManagementWorkspaceShell
            title="Attendance Management"
            description="Calculate attendance-based DTR outputs, review recent payroll batches, and jump into the dedicated attendance logs workspace."
            eyebrow="Attendance workspace"
            breadcrumb={["Attendance Management"]}
        >
            <Head title="Attendance Management" />

            <section className="grid gap-4 xl:grid-cols-3">
                <SectionCard>
                    <p className="text-sm text-slate-400">Calculated DTRs</p>
                    <p className="mt-3 text-3xl font-semibold text-foreground">
                        {reports.length}
                    </p>
                </SectionCard>
                <SectionCard>
                    <p className="text-sm text-slate-400">Target scopes</p>
                    <p className="mt-3 text-3xl font-semibold text-foreground">
                        {options?.scopes?.length ?? 0}
                    </p>
                </SectionCard>
                <SectionCard>
                    <div className="flex items-center justify-between gap-4">
                        <div>
                            <p className="text-sm text-slate-400">
                                Attendance logs
                            </p>
                            <p className="mt-3 text-3xl font-semibold text-foreground">
                                Workspace
                            </p>
                        </div>
                        <div className="p-3 border rounded-2xl border-white/10 bg-white/5">
                            <ClipboardList className="w-5 h-5 text-emerald-300" />
                        </div>
                    </div>
                </SectionCard>
            </section>

            <section className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
                <SectionCard className="flex flex-col h-full">
                    <div className="flex items-start justify-between gap-4">
                        <div>
                            <p className="text-sm font-medium uppercase tracking-[0.24em] text-emerald-600 dark:text-emerald-300">
                                DTR calculation
                            </p>
                            <h2 className="mt-3 text-2xl font-semibold text-slate-950 dark:text-white">
                                Calculate attendance DTR
                            </h2>
                            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                                Calculate a payroll-ready DTR using attendance
                                records, work schedules, and approved requests
                                for the selected cutoff period.
                            </p>
                        </div>
                        <div className="p-3 border rounded-2xl border-emerald-300/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200">
                            <FileSpreadsheet className="w-5 h-5" />
                        </div>
                    </div>

                    {formError ? (
                        <div className="px-4 py-3 mt-6 text-sm border rounded-2xl border-rose-400/20 bg-rose-400/10 text-rose-200">
                            {formError}
                        </div>
                    ) : null}

                    <div className="grid gap-4 mt-6 md:grid-cols-2">
                        <Field
                            label="Batch name"
                            required
                            error={errors.batch_name?.[0]}
                        >
                            <Input
                                value={generationForm.batch_name}
                                onChange={(event) =>
                                    setGenerationField(
                                        "batch_name",
                                        event.target.value,
                                    )
                                }
                                placeholder="Payroll batch name"
                                className="h-11 rounded-2xl"
                                required
                            />
                        </Field>
                        <Field label="Scope" required error={errors.scope?.[0]}>
                            <Select
                                value={generationForm.scope}
                                onValueChange={(value) =>
                                    (() => {
                                        setFormError("");
                                        setGenerationForm((current) => ({
                                            ...current,
                                            scope: value,
                                            division:
                                                value === "all"
                                                    ? ""
                                                    : current.division,
                                            section:
                                                value === "all" ||
                                                value === "division"
                                                    ? ""
                                                    : current.section,
                                        }));
                                        setErrors((current) => ({
                                            ...current,
                                            scope: [],
                                            division: [],
                                            section: [],
                                        }));
                                    })()
                                }
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Select scope" />
                                </SelectTrigger>
                                <SelectContent>
                                    {(options?.scopes ?? []).map((scope) => (
                                        <SelectItem
                                            key={scope.value}
                                            value={scope.value}
                                        >
                                            {scope.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </Field>
                        <Field label="Division" error={errors.division?.[0]}>
                            <Select
                                value={generationForm.division || ALL_VALUE}
                                onValueChange={(value) =>
                                    (() => {
                                        setFormError("");
                                        setGenerationForm((current) => ({
                                            ...current,
                                            division:
                                                value === ALL_VALUE
                                                    ? ""
                                                    : value,
                                            section: "",
                                        }));
                                        setErrors((current) => ({
                                            ...current,
                                            division: [],
                                            section: [],
                                        }));
                                    })()
                                }
                                disabled={generationForm.scope === "all"}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="All divisions" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value={ALL_VALUE}>
                                        All divisions
                                    </SelectItem>
                                    {(options?.divisions ?? []).map(
                                        (division) => (
                                            <SelectItem
                                                key={division}
                                                value={division}
                                            >
                                                {division}
                                            </SelectItem>
                                        ),
                                    )}
                                </SelectContent>
                            </Select>
                        </Field>
                        <Field label="Section" error={errors.section?.[0]}>
                            <Select
                                value={generationForm.section || ALL_VALUE}
                                onValueChange={(value) =>
                                    setGenerationField(
                                        "section",
                                        value === ALL_VALUE ? "" : value,
                                    )
                                }
                                disabled={generationForm.scope !== "section"}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="All sections" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value={ALL_VALUE}>
                                        All sections
                                    </SelectItem>
                                    {availableSections.map((section) => (
                                        <SelectItem
                                            key={`${section.division}-${section.name}`}
                                            value={section.name}
                                        >
                                            {section.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </Field>
                        <Field
                            label="Reference month"
                            required
                            error={errors.reference_month?.[0]}
                        >
                            <Select
                                value={generationForm.reference_month}
                                onValueChange={(value) =>
                                    setGenerationField("reference_month", value)
                                }
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Select reference month" />
                                </SelectTrigger>
                                <SelectContent>
                                    {referenceMonthOptions.map((month) => (
                                        <SelectItem
                                            key={month.value}
                                            value={month.value}
                                        >
                                            {month.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </Field>
                        <Field
                            label="Cutoff period"
                            required
                            error={errors.cutoff?.[0]}
                        >
                            <Select
                                value={generationForm.cutoff}
                                onValueChange={(value) =>
                                    setGenerationField("cutoff", value)
                                }
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Select cutoff" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="first_half">
                                        1-15 of the month
                                    </SelectItem>
                                    <SelectItem value="second_half">
                                        16-end of the month
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                        </Field>
                    </div>

                    <div className="flex flex-wrap gap-3 mt-6">
                        <Button
                            type="button"
                            onClick={() => void handleCalculate()}
                            disabled={
                                generating ||
                                recalculatingReportId !== null ||
                                isActiveDtrProcess(activeProcess)
                            }
                            className="px-5 text-white h-11 rounded-2xl bg-emerald-500 hover:bg-emerald-400"
                        >
                            <RefreshCcw
                                className={
                                    calculateProcess ? "animate-spin" : ""
                                }
                            />
                            <DtrProcessPercentageLabel
                                process={calculateProcess}
                                idleLabel="Calculate DTR"
                                activeLabel="Calculating"
                            />
                        </Button>
                    </div>
                </SectionCard>

                <GeneratedDtrReportsPanel
                    title="Recent calculated DTRs"
                    description="Stored attendance batches"
                    reports={reports}
                    emptyMessage="Calculated DTR batches will appear here once you finish your first run."
                    className="flex h-full max-h-[39rem] flex-col"
                    contentClassName="flex min-h-0 flex-1 flex-col"
                    reportsClassName="max-h-full overflow-y-auto pr-1 app-scrollbar"
                    onRecalculate={(report) => void handleRecalculate(report)}
                    recalculatingReportId={recalculatingReportId}
                    activeProcess={activeProcess}
                />
            </section>

            <Dialog
                open={validationDialogOpen}
                onOpenChange={setValidationDialogOpen}
            >
                <DialogContent className="max-w-3xl overflow-hidden rounded-[2rem] border-amber-400/40 bg-white p-0 shadow-[0_32px_90px_rgba(245,158,11,0.28)] dark:border-amber-300/20 dark:bg-slate-950 dark:shadow-[0_32px_110px_rgba(245,158,11,0.18)]">
                    <DialogHeader className="border-b border-amber-300/30 bg-[radial-gradient(circle_at_top_left,_rgba(251,191,36,0.28),_transparent_42%),linear-gradient(135deg,rgba(255,251,235,0.98),rgba(255,247,237,0.94))] px-6 pb-6 pt-6 dark:border-amber-300/15 dark:bg-[radial-gradient(circle_at_top_left,_rgba(251,191,36,0.22),_transparent_42%),linear-gradient(135deg,rgba(69,26,3,0.96),rgba(17,24,39,0.98))]">
                        <div className="flex items-start gap-4">
                            <div className="rounded-[1.25rem] border border-amber-400/40 bg-amber-500 px-3 py-3 text-white shadow-lg shadow-amber-500/30">
                                <AlertTriangle className="w-6 h-6" />
                            </div>
                            <div className="min-w-0">
                                <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-amber-700 dark:text-amber-200">
                                    Warning State
                                </p>
                                <DialogTitle className="mt-2 text-2xl font-semibold text-slate-950 dark:text-white">
                                    Validation review needed
                                </DialogTitle>
                                <DialogDescription className="max-w-2xl mt-2 text-sm leading-6 text-slate-700 dark:text-slate-200">
                                    Attendance calculation stopped because the
                                    selected cutoff contains invalid or
                                    incomplete records. Review the flagged items
                                    below before continuing.
                                </DialogDescription>
                                <div className="mt-4 inline-flex rounded-full border border-amber-400/30 bg-amber-500/15 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-amber-800 dark:border-amber-300/20 dark:bg-amber-400/10 dark:text-amber-100">
                                    {validationIssues.length} issue
                                    {validationIssues.length === 1
                                        ? ""
                                        : "s"}{" "}
                                    detected
                                </div>
                            </div>
                        </div>
                    </DialogHeader>

                    <div className="px-6 py-3 text-sm border-b border-amber-300/20 bg-amber-50/70 text-amber-900 dark:border-amber-300/10 dark:bg-amber-500/5 dark:text-amber-100">
                        This is an abnormal calculation result. The DTR was not
                        finalized.
                    </div>

                    <div className="max-h-[50vh] space-y-3 overflow-y-auto bg-white px-6 py-5 app-scrollbar dark:bg-slate-950">
                        {validationIssues.map((issue, index) => (
                            <div
                                key={`${issue}-${index}`}
                                className="rounded-[1.4rem] border border-amber-300/35 bg-[linear-gradient(135deg,rgba(255,251,235,1),rgba(255,247,237,0.98))] px-4 py-4 text-sm leading-6 text-slate-800 shadow-sm dark:border-amber-300/15 dark:bg-[linear-gradient(135deg,rgba(120,53,15,0.28),rgba(30,41,59,0.45))] dark:text-slate-100"
                            >
                                <div className="flex items-start gap-3">
                                    <span className="mt-0.5 inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-amber-500 text-[11px] font-bold text-white shadow-sm">
                                        !
                                    </span>
                                    <span>{issue}</span>
                                </div>
                            </div>
                        ))}
                    </div>

                    <DialogFooter className="px-6 py-4 border-t border-amber-300/20 bg-slate-50/80 dark:border-amber-300/10 dark:bg-slate-900/80">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() =>
                                router.visit("/attendance-management/logs")
                            }
                            className="bg-white h-11 rounded-2xl border-amber-300/40 text-amber-900 hover:bg-amber-50 dark:border-amber-300/20 dark:bg-white/5 dark:text-amber-100 dark:hover:bg-amber-500/10"
                        >
                            <ClipboardList className="w-4 h-4" />
                            Open Attendance Logs
                        </Button>
                        <Button
                            type="button"
                            onClick={() => setValidationDialogOpen(false)}
                            className="text-white h-11 rounded-2xl bg-amber-500 hover:bg-amber-400"
                        >
                            Close
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </ManagementWorkspaceShell>
    );
}

function Field({ label, required, error, children }) {
    return (
        <label className="grid gap-2 text-sm text-slate-700 dark:text-slate-300">
            <span>
                {label}
                {required ? (
                    <span className="ml-1 text-rose-500 dark:text-rose-300">
                        *
                    </span>
                ) : null}
            </span>
            {children}
            {error ? (
                <span className="text-xs text-rose-600 dark:text-rose-300">
                    {error}
                </span>
            ) : null}
        </label>
    );
}

function formatMonthValue(year, month) {
    return [year, String(month).padStart(2, "0")].join("-");
}

function normalizeDtrProgressPayload(payload) {
    if (!payload) {
        return null;
    }

    const percentage = Math.max(
        0,
        Math.min(
            100,
            Math.round(
                Number(payload.percentage ?? payload.progress_percentage) || 0,
            ),
        ),
    );
    const finished = Boolean(payload.finished);

    return {
        action: payload.action ?? null,
        report_id:
            payload.report_id === null || payload.report_id === undefined
                ? null
                : Number(payload.report_id),
        batch_name: payload.batch_name ?? null,
        period_label: payload.period_label ?? null,
        request_token: payload.request_token ?? null,
        message: payload.message ?? null,
        percentage,
        progress_percentage: percentage,
        finished,
        failed: Boolean(payload.failed),
        status: payload.status ?? (finished ? "completed" : "progress"),
    };
}
