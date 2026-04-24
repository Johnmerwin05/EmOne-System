// @ts-nocheck
import { Download, Eye } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useReactToPrint } from "react-to-print";

import {
    PAYSLIP_DOCUMENT_STYLES,
    PayslipPreview,
} from "@/Components/payslip-preview";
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
import { cn, formatCurrency, formatDateTime } from "@/lib/utils";
import { fetchPayrollPayslip, fetchPortalPayslip } from "@/services/payroll";

export function GeneratedPayslipsPanel({
    title,
    description,
    payslips,
    emptyMessage,
    timezone = "UTC",
    highlightedPayslipId = null,
    className,
    contentClassName,
    itemsClassName,
    source = "payroll",
}) {
    const systemSettings = useSystemSettings();
    const [previewState, setPreviewState] = useState(null);
    const [previewOpen, setPreviewOpen] = useState(false);
    const [loadingPreview, setLoadingPreview] = useState(false);
    const [printingPayslip, setPrintingPayslip] = useState(false);
    const modalPayslipRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        if (!highlightedPayslipId) {
            return;
        }

        const matchingPayslip = payslips.find(
            (item) => Number(item.id) === Number(highlightedPayslipId),
        );

        if (matchingPayslip) {
            void openPayslipPreview(matchingPayslip);
        }
    }, [highlightedPayslipId, payslips]);

    const printPayslipDocument = useReactToPrint({
        contentRef: modalPayslipRef,
        documentTitle: () => buildPayslipDocumentTitle(previewState),
        pageStyle: PAYSLIP_DOCUMENT_STYLES,
        onBeforePrint: async () => {
            setPrintingPayslip(true);
        },
        onAfterPrint: () => {
            setPrintingPayslip(false);
        },
        onPrintError: () => {
            setPrintingPayslip(false);
            toast.error("Print failed", {
                description:
                    "The payslip could not be opened in the print dialog.",
            });
        },
    });

    async function openPayslipPreview(item) {
        setPreviewOpen(true);
        setPreviewState(item);
        setLoadingPreview(true);

        try {
            const response =
                source === "portal"
                    ? await fetchPortalPayslip(Number(item.id))
                    : await fetchPayrollPayslip(Number(item.id));

            setPreviewState(response.data ?? item);
        } catch {
            toast.error("Preview unavailable", {
                description:
                    "The payslip preview could not be loaded right now.",
            });
        } finally {
            setLoadingPreview(false);
        }
    }

    function handlePrintPayslip() {
        if (!modalPayslipRef.current || !previewState) {
            return;
        }

        try {
            void printPayslipDocument();
        } catch {
            setPrintingPayslip(false);
            toast.error("Print failed", {
                description:
                    "The payslip could not be opened in the print dialog.",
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
                    {payslips.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-slate-300/70 bg-white/75 px-4 py-8 text-sm text-slate-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-400">
                            {emptyMessage}
                        </div>
                    ) : (
                        <div className={cn("grid gap-3", itemsClassName)}>
                            {payslips.map((item) => {
                                const totals = item?.payload?.totals ?? {};

                                return (
                                    <div
                                        key={item.id}
                                        className="flex items-start justify-between gap-4 rounded-2xl border border-slate-200/70 bg-white/85 px-4 py-4 transition hover:border-emerald-300/70 hover:bg-emerald-50/60 dark:border-white/10 dark:bg-white/5 dark:hover:border-emerald-400/30 dark:hover:bg-emerald-500/10"
                                    >
                                        <div className="min-w-0">
                                            <p className="text-sm font-semibold text-slate-950 dark:text-white">
                                                {item.payslip_number}
                                            </p>
                                            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                                                {item.employee?.full_name}
                                            </p>
                                            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                                {item.employee?.employee_code} •{" "}
                                                {item.run?.run_number}
                                            </p>
                                            <p className="mt-1 text-xs font-medium uppercase tracking-[0.18em] text-emerald-600 dark:text-emerald-300">
                                                {item.period_label ??
                                                    `${item.run?.period_start ?? "N/A"} to ${item.run?.period_end ?? "N/A"}`}
                                            </p>
                                            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                                                Net pay{" "}
                                                <span className="font-semibold text-slate-950 dark:text-white">
                                                    {formatCurrency(
                                                        Number(
                                                            totals?.net_pay ?? 0,
                                                        ),
                                                    )}
                                                </span>
                                                {" • "}
                                                Issued{" "}
                                                {formatDateTime(
                                                    item.issued_at,
                                                    timezone,
                                                )}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    void openPayslipPreview(item)
                                                }
                                                className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200/70 bg-slate-50 text-slate-600 dark:border-white/10 dark:bg-slate-950/70 dark:text-slate-300"
                                            >
                                                <Eye className="h-4 w-4" />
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
                    <DialogHeader className="border-b border-slate-200/70 px-6 pb-5 pt-6 text-left dark:border-white/10">
                        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                            <div>
                                <DialogTitle className="text-slate-950 dark:text-white">
                                    Payslip Preview
                                </DialogTitle>
                                <DialogDescription className="mt-2 text-slate-600 dark:text-slate-300">
                                    Review the selected payslip, then print or
                                    save it as PDF from the browser dialog.
                                </DialogDescription>
                            </div>
                            <div className="mr-10 flex flex-wrap gap-3">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={handlePrintPayslip}
                                    disabled={loadingPreview || !previewState}
                                    className="h-10 rounded-2xl border-slate-200/70 bg-white/90 px-4 text-slate-700 hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
                                >
                                    <Download />
                                    {printingPayslip
                                        ? "Opening..."
                                        : "Print / Save PDF"}
                                </Button>
                            </div>
                        </div>
                    </DialogHeader>

                    <div className="flex max-h-[calc(92vh-88px)] justify-start overflow-auto bg-slate-100 px-2 py-4 dark:bg-slate-900 sm:px-3 sm:py-5 print:bg-white print:p-0">
                        {loadingPreview ? (
                            <div className="mx-auto px-6 py-12 text-sm text-slate-500 dark:text-slate-400">
                                Loading payslip preview...
                            </div>
                        ) : previewState ? (
                            <div
                                ref={modalPayslipRef}
                                className="mx-auto inline-block w-[794px] min-w-[794px] max-w-[794px] shrink-0 bg-white print:m-0 print:block print:w-[210mm] print:min-w-0 print:max-w-[210mm]"
                            >
                                <PayslipPreview
                                    payslip={previewState}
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

function buildPayslipDocumentTitle(payslip) {
    const employeeLabel =
        payslip?.employee?.employee_code ||
        payslip?.employee?.full_name ||
        "employee";
    const startDate =
        payslip?.run?.period_start ||
        payslip?.payload?.period?.start_date ||
        "start";
    const endDate =
        payslip?.run?.period_end ||
        payslip?.payload?.period?.end_date ||
        "end";

    return `payslip-${employeeLabel}-${startDate}-to-${endDate}`;
}
