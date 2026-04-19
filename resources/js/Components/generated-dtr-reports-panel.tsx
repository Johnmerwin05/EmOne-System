// @ts-nocheck
import { Eye, Printer, RefreshCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useReactToPrint } from "react-to-print";

import {
    DtrReportPreview,
    DTR_REPORT_DOCUMENT_STYLES,
} from "@/Components/dtr-report-preview";
import {
    DtrProcessPercentageLabel,
    isActiveDtrProcess,
} from "@/Components/dtr-process-progress";
import { Button } from "@/Components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/Components/ui/card";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/Components/ui/dialog";
import { useSystemSettings } from "@/hooks/use-system-settings";
import { toast } from "@/lib/toast";
import { cn, formatDateTime } from "@/lib/utils";
import {
    fetchAttendanceManagementGeneratedDtrReport,
    fetchPortalAttendanceReport,
} from "@/services/attendance-management";

export function GeneratedDtrReportsPanel({
    title,
    description,
    reports,
    emptyMessage,
    timezone = "UTC",
    highlightedReportId = null,
    className,
    contentClassName,
    reportsClassName,
    onRecalculate,
    recalculatingReportId = null,
    activeProcess = null,
    reportSource = "attendance-management",
}) {
    const systemSettings = useSystemSettings();
    const [previewState, setPreviewState] = useState(null);
    const [previewOpen, setPreviewOpen] = useState(false);
    const [printingDtr, setPrintingDtr] = useState(false);
    const [loadingPreview, setLoadingPreview] = useState(false);
    const modalReportRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        if (!highlightedReportId) {
            return;
        }

        const matchingReport = reports.find(
            (item) => Number(item.id) === Number(highlightedReportId),
        );

        if (matchingReport) {
            openReportPreview(matchingReport);
        }
    }, [highlightedReportId, reports]);

    const printDtrDocument = useReactToPrint({
        contentRef: modalReportRef,
        documentTitle: () => buildPrintDocumentTitle(previewState?.report),
        pageStyle: DTR_REPORT_DOCUMENT_STYLES,
        onBeforePrint: async () => {
            setPrintingDtr(true);
        },
        onAfterPrint: () => {
            setPrintingDtr(false);
        },
        onPrintError: () => {
            setPrintingDtr(false);
            toast.error("Print failed", {
                description: "The DTR could not be opened in the print dialog.",
            });
        },
    });

    async function openReportPreview(item) {
        setPreviewOpen(true);
        setPreviewState(item);
        setLoadingPreview(true);

        try {
            const response =
                reportSource === "portal"
                    ? await fetchPortalAttendanceReport(Number(item.id))
                    : await fetchAttendanceManagementGeneratedDtrReport(
                          Number(item.id),
                      );

            setPreviewState(response.data ?? item);
        } catch {
            toast.error("Preview unavailable", {
                description: "The DTR preview could not be loaded right now.",
            });
        } finally {
            setLoadingPreview(false);
        }
    }

    function handlePrintDtr() {
        if (
            !modalReportRef.current ||
            !previewState?.report?.employees?.length
        ) {
            return;
        }

        try {
            void printDtrDocument();
        } catch {
            setPrintingDtr(false);
            toast.error("Print failed", {
                description: "The DTR could not be opened in the print dialog.",
            });
        }
    }

    return (
        <>
            <Card className={className}>
                <CardHeader>
                    <CardDescription>{description}</CardDescription>
                    <CardTitle>{title}</CardTitle>
                </CardHeader>
                <CardContent className={contentClassName}>
                    {reports.length === 0 ? (
                        <div className="px-4 py-8 text-sm border border-dashed rounded-2xl border-slate-300/70 bg-white/75 text-slate-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-400">
                            {emptyMessage}
                        </div>
                    ) : (
                        <div className={cn("grid gap-3", reportsClassName)}>
                            {reports.map((item) => {
                                const isRecalculatingCurrentReport =
                                    Number(recalculatingReportId) ===
                                    Number(item.id);
                                const recalculateDisabled =
                                    isRecalculatingCurrentReport ||
                                    isActiveDtrProcess(activeProcess);
                                const reportProcess =
                                    activeProcess?.action === "recalculate" &&
                                    Number(activeProcess?.report_id) ===
                                        Number(item.id) &&
                                    isActiveDtrProcess(activeProcess)
                                        ? activeProcess
                                        : null;

                                return (
                                    <div
                                        key={item.id}
                                        className="flex items-start justify-between gap-4 px-4 py-4 transition border rounded-2xl border-slate-200/70 bg-white/85 hover:border-emerald-300/70 hover:bg-emerald-50/60 dark:border-white/10 dark:bg-white/5 dark:hover:border-emerald-400/30 dark:hover:bg-emerald-500/10"
                                    >
                                        <div className="min-w-0">
                                            <p className="text-sm font-semibold text-slate-950 dark:text-white">
                                                {item.period_label}
                                            </p>
                                            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                                {item.scope_label}
                                            </p>
                                            {item.batch_name ? (
                                                <p className="mt-1 text-xs font-medium uppercase tracking-[0.18em] text-emerald-600 dark:text-emerald-300">
                                                    Batch: {item.batch_name}
                                                </p>
                                            ) : null}
                                            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                                Generated by{" "}
                                                {item.generated_by ?? "System"}{" "}
                                                on{" "}
                                                {formatDateTime(
                                                    item.generated_at,
                                                    timezone,
                                                )}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0">
                                            {onRecalculate ? (
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    onClick={() =>
                                                        onRecalculate(item)
                                                    }
                                                    disabled={
                                                        recalculateDisabled
                                                    }
                                                    className={cn(
                                                        "h-10 rounded-2xl px-3 transition border-slate-200/70 text-slate-700 dark:border-white/10 dark:bg-slate-950/70 dark:text-slate-200 dark:hover:bg-white/10",
                                                        recalculateDisabled
                                                            ? "bg-white/50"
                                                            : "bg-white/90",
                                                    )}
                                                >
                                                    <RefreshCcw
                                                        className={
                                                            isRecalculatingCurrentReport
                                                                ? "h-4 w-4 animate-spin"
                                                                : "h-4 w-4"
                                                        }
                                                    />
                                                    <DtrProcessPercentageLabel
                                                        process={reportProcess}
                                                        idleLabel="Recalculate"
                                                        activeLabel="Recalculating"
                                                    />
                                                </Button>
                                            ) : null}
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    void openReportPreview(item)
                                                }
                                                className="inline-flex items-center justify-center w-10 h-10 border rounded-2xl border-slate-200/70 bg-slate-50 text-slate-600 dark:border-white/10 dark:bg-slate-950/70 dark:text-slate-300"
                                            >
                                                <Eye className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </CardContent>
            </Card>

            <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
                <DialogContent className="max-h-[98vh] max-w-[calc(100vw-1rem)] gap-0 overflow-hidden border-slate-200/70 bg-white p-0 sm:max-w-[98vw] dark:border-white/10 dark:bg-slate-950">
                    <DialogHeader className="px-6 pt-6 pb-5 text-left border-b border-slate-200/70 dark:border-white/10">
                        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                            <div>
                                <DialogTitle className="text-slate-950 dark:text-white">
                                    Generated DTR Preview
                                </DialogTitle>
                                <DialogDescription className="mt-2 text-slate-600 dark:text-slate-300">
                                    {previewState?.scope_label} for{" "}
                                    {previewState?.period_label}
                                </DialogDescription>
                            </div>
                            <div className="flex flex-wrap gap-3 mr-10">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={handlePrintDtr}
                                    disabled={
                                        loadingPreview ||
                                        !previewState?.report?.employees?.length
                                    }
                                    className="h-10 px-4 rounded-2xl border-slate-200/70 bg-white/90 text-slate-700 hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
                                >
                                    <Printer />
                                    {printingDtr ? "Opening..." : "Print DTR"}
                                </Button>
                            </div>
                        </div>
                    </DialogHeader>

                    <div className="flex max-h-[calc(92vh-88px)] justify-start overflow-auto bg-slate-100 px-2 py-4 dark:bg-slate-900 sm:px-3 sm:py-5 print:bg-white print:p-0">
                        {loadingPreview ? (
                            <div className="px-6 py-12 mx-auto text-sm text-slate-500 dark:text-slate-400">
                                Loading DTR preview...
                            </div>
                        ) : previewState?.report ? (
                            <div
                                ref={modalReportRef}
                                className="mx-auto inline-block w-[1123px] min-w-[1123px] max-w-[1123px] shrink-0 bg-white print:m-0 print:block print:w-[297mm] print:min-w-0 print:max-w-[297mm]"
                            >
                                <DtrReportPreview
                                    report={previewState.report}
                                    company={systemSettings}
                                    timezone={timezone}
                                />
                            </div>
                        ) : null}
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}

function buildPrintDocumentTitle(report) {
    const startDate = report?.period?.start_date ?? "start";
    const endDate = report?.period?.end_date ?? "end";
    const employeeLabel =
        report?.employees?.length === 1
            ? report.employees[0]?.employee?.employee_code ||
              report.employees[0]?.employee?.full_name ||
              "employee"
            : `${report?.employees?.length ?? 0}-employees`;

    return `dtr-${employeeLabel}-${startDate}-to-${endDate}`;
}
