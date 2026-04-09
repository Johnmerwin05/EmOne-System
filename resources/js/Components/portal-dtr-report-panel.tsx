// @ts-nocheck
import { Download, Eye, Printer, RefreshCcw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import generatePDF, { Margin, Resolution } from "react-to-pdf";
import { useReactToPrint } from "react-to-print";

import {
    DtrReportPreview,
    DTR_REPORT_DOCUMENT_STYLES,
} from "@/Components/dtr-report-preview";
import { Button } from "@/Components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/Components/ui/card";
import { DatePicker } from "@/Components/ui/date-picker";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/Components/ui/dialog";
import { Input } from "@/Components/ui/input";
import { RadioItem } from "@/Components/ui/radio-group";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/Components/ui/select";
import { useSystemSettings } from "@/hooks/use-system-settings";
import { toast } from "@/lib/toast";
import { formatDateTime } from "@/lib/utils";
import { fetchDtrReport } from "@/services/attendance-reports";

const selectorPanel =
    "rounded-3xl border border-slate-200/70 bg-white/80 p-4 shadow-sm dark:border-white/10 dark:bg-white/5";

export function PortalDtrReportPanel({ reportOptions, activity }) {
    const reportHistoryStorageKey = `portal-dtr-report-history-${activity?.user?.id ?? "guest"}`;
    const [reportFilters, setReportFilters] = useState(
        reportOptions?.default_filters ?? {
            start_date: "",
            end_date: "",
            employee_ids: [],
        },
    );
    const [employeeSearch, setEmployeeSearch] = useState("");
    const [reportRange, setReportRange] = useState("first_half");
    const [reportData, setReportData] = useState(null);
    const [reportHistory, setReportHistory] = useState(() => {
        if (typeof window === "undefined") {
            return [];
        }

        try {
            const storedValue = window.localStorage.getItem(
                reportHistoryStorageKey,
            );
            const parsedValue = storedValue ? JSON.parse(storedValue) : [];

            return Array.isArray(parsedValue) ? parsedValue : [];
        } catch {
            return [];
        }
    });
    const [previewState, setPreviewState] = useState(null);
    const [previewOpen, setPreviewOpen] = useState(false);
    const [generatingReport, setGeneratingReport] = useState(false);
    const [printingDtr, setPrintingDtr] = useState(false);
    const [downloadingPdf, setDownloadingPdf] = useState(false);
    const systemSettings = useSystemSettings();
    const reportRef = useRef<HTMLDivElement | null>(null);
    const modalReportRef = useRef<HTMLDivElement | null>(null);
    const displayTimezone = activity?.clock?.timezone ?? "UTC";

    useEffect(() => {
        if (typeof window === "undefined") {
            return;
        }

        window.localStorage.setItem(
            reportHistoryStorageKey,
            JSON.stringify(reportHistory),
        );
    }, [reportHistory]);

    const visibleEmployees = useMemo(() => {
        const search = employeeSearch.trim().toLowerCase();

        if (!search) {
            return reportOptions?.employees ?? [];
        }

        return (reportOptions?.employees ?? []).filter((item) =>
            [
                item.full_name,
                item.employee_code,
                item.department,
                item.section,
                item.position,
            ]
                .filter(Boolean)
                .join(" ")
                .toLowerCase()
                .includes(search),
        );
    }, [employeeSearch, reportOptions?.employees]);

    const allVisibleSelected =
        visibleEmployees.length > 0 &&
        visibleEmployees.every((item) =>
            reportFilters.employee_ids.includes(item.id),
        );

    function setReportField(field, value) {
        setReportFilters((current) => ({
            ...current,
            [field]: value,
        }));
    }

    function toggleEmployee(employeeId) {
        setReportFilters((current) => {
            const isSelected = current.employee_ids.includes(employeeId);

            return {
                ...current,
                employee_ids: isSelected
                    ? current.employee_ids.filter((id) => id !== employeeId)
                    : [...current.employee_ids, employeeId].sort(
                          (a, b) => a - b,
                      ),
            };
        });
    }

    function toggleVisibleEmployees() {
        setReportFilters((current) => ({
            ...current,
            employee_ids: allVisibleSelected
                ? current.employee_ids.filter(
                      (id) => !visibleEmployees.some((item) => item.id === id),
                  )
                : Array.from(
                      new Set([
                          ...current.employee_ids,
                          ...visibleEmployees.map((item) => item.id),
                      ]),
                  ).sort((a, b) => a - b),
        }));
    }

    async function generateReport() {
        if (!reportFilters.start_date) {
            toast.error("Missing report period", {
                description:
                    "Select a month reference date for the DTR period.",
            });
            return;
        }

        if (
            reportOptions?.permissions?.can_select_employees &&
            reportFilters.employee_ids.length === 0
        ) {
            toast.error("No employees selected", {
                description: "Choose at least one employee for the DTR report.",
            });
            return;
        }

        try {
            setGeneratingReport(true);
            const effectiveFilters = buildEffectiveReportFilters(
                reportFilters,
                reportRange,
            );
            const response = await fetchDtrReport(effectiveFilters);
            const nextReport = response.data;

            setReportData(nextReport);
            setReportHistory((current) => {
                const nextEntry = buildHistoryEntry(nextReport);

                return [
                    nextEntry,
                    ...current.filter((entry) => entry.id !== nextEntry.id),
                ].slice(0, 8);
            });

            toast.success("DTR report ready", {
                description: "The report preview has been refreshed.",
            });
        } catch (error) {
            const description = error?.response?.data?.errors
                ? Object.values(error.response.data.errors).flat().join(" ")
                : "The DTR report could not be generated.";

            toast.error("Report generation failed", {
                description,
            });
        } finally {
            setGeneratingReport(false);
        }
    }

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

    async function handleDownloadPdf() {
        if (
            !modalReportRef.current ||
            !previewState?.report?.employees?.length
        ) {
            return;
        }

        try {
            setDownloadingPdf(true);
            await generatePDF(modalReportRef, {
                filename: buildPdfFilename(previewState.report),
                method: "save",
                resolution: Resolution.MEDIUM,
                page: {
                    margin: Margin.NONE,
                    format: "A4",
                    orientation: "landscape",
                },
                canvas: {
                    mimeType: "image/jpeg",
                    qualityRatio: 1,
                },
                overrides: {
                    pdf: {
                        compress: true,
                    },
                    canvas: {
                        useCORS: true,
                    },
                },
            });
        } catch {
            toast.error("PDF export failed", {
                description: "The DTR PDF could not be generated.",
            });
        } finally {
            setDownloadingPdf(false);
        }
    }

    function openReportPreview(report, title, description) {
        setPreviewState({
            report,
            title,
            description,
        });
        setPreviewOpen(true);
    }

    function openCurrentPreview() {
        if (!reportData?.employees?.length) {
            return;
        }

        openReportPreview(
            reportData,
            "DTR Preview",
            "Review this generated report, then export it to PDF or print directly from the modal.",
        );
    }

    function openHistoryPreview(entry) {
        openReportPreview(
            entry.report,
            "Generated DTR Preview",
            `${entry.periodLabel} - ${entry.employeeSummary}`,
        );
    }

    return (
        <>
            <Card>
                <CardHeader className="gap-3">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                        <div>
                            <CardDescription>
                                DTR report generation
                            </CardDescription>
                            <CardTitle>
                                Professional Attendance Report
                            </CardTitle>
                            <p className="max-w-3xl mt-2 text-sm text-slate-600 dark:text-slate-400">
                                Generate a clean DTR preview with company
                                details, employee summaries, and signature lines
                                in a full-page A4 print-ready layout.
                            </p>
                        </div>
                        <div className="px-4 py-3 text-sm border rounded-2xl border-sky-300/30 bg-sky-500/10 text-sky-700 dark:border-sky-400/20 dark:text-sky-200">
                            <p className="font-medium">
                                Scope:{" "}
                                {reportOptions?.permissions?.scope?.label}
                            </p>
                            <p className="mt-1">
                                {reportOptions?.permissions?.scope?.description}
                            </p>
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="space-y-6">
                    <section className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
                        <div className="space-y-4">
                            <div className={selectorPanel}>
                                <p className="text-xs font-medium uppercase tracking-[0.24em] text-slate-500">
                                    Report period
                                </p>
                                <div className="grid gap-4 mt-4 md:grid-cols-2">
                                    <label className="grid gap-2 text-sm text-slate-700 dark:text-slate-300">
                                        <span>Start date</span>
                                        <DatePicker
                                            value={reportFilters.start_date}
                                            onChange={(value) =>
                                                setReportField(
                                                    "start_date",
                                                    value,
                                                )
                                            }
                                            className="border-slate-200/70 bg-white/80 text-slate-950 hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-white dark:hover:bg-white/10"
                                        />
                                    </label>
                                    <label className="grid gap-2 text-sm text-slate-700 dark:text-slate-300">
                                        <span>End date</span>
                                        <DatePicker
                                            value={reportFilters.end_date}
                                            onChange={(value) =>
                                                setReportField(
                                                    "end_date",
                                                    value,
                                                )
                                            }
                                            className="border-slate-200/70 bg-white/80 text-slate-950 hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-white dark:hover:bg-white/10"
                                        />
                                    </label>
                                </div>
                            </div>

                            {reportOptions?.permissions
                                ?.can_select_employees ? (
                                <div className={selectorPanel}>
                                    <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                                        <div>
                                            <p className="text-xs font-medium uppercase tracking-[0.24em] text-slate-500">
                                                Employee selection
                                            </p>
                                            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                                                Select one or more employees to
                                                include in the DTR report.
                                            </p>
                                        </div>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={toggleVisibleEmployees}
                                            className="h-10 rounded-2xl border-slate-200/70 bg-white/80 text-slate-700 hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
                                        >
                                            {allVisibleSelected
                                                ? "Clear visible"
                                                : "Select visible"}
                                        </Button>
                                    </div>
                                    <Input
                                        value={employeeSearch}
                                        onChange={(event) =>
                                            setEmployeeSearch(
                                                event.target.value,
                                            )
                                        }
                                        placeholder="Search employees"
                                        className="mt-4 h-11 rounded-2xl border-slate-200/70 bg-white/80 text-slate-950 placeholder:text-slate-400 dark:border-white/10 dark:bg-white/5 dark:text-white"
                                    />
                                    <div className="grid gap-2 pr-1 mt-4 overflow-y-auto max-h-72">
                                        {visibleEmployees.map((item) => (
                                            <RadioItem
                                                key={item.id}
                                                checked={reportFilters.employee_ids.includes(
                                                    item.id,
                                                )}
                                                selectionRole="checkbox"
                                                onSelect={() =>
                                                    toggleEmployee(item.id)
                                                }
                                                className="items-start"
                                            >
                                                <span>
                                                    <span className="block font-medium text-slate-950 dark:text-white">
                                                        {item.full_name}
                                                    </span>
                                                    <span className="block text-xs text-slate-500 dark:text-slate-400">
                                                        {item.employee_code} -{" "}
                                                        {item.department ||
                                                            "No department"}
                                                        {item.section
                                                            ? ` - ${item.section}`
                                                            : ""}
                                                    </span>
                                                </span>
                                            </RadioItem>
                                        ))}
                                    </div>
                                </div>
                            ) : (
                                <div className={selectorPanel}>
                                    <p className="text-xs font-medium uppercase tracking-[0.24em] text-slate-500">
                                        Employee selection
                                    </p>
                                    <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
                                        This report is scoped to your own
                                        attendance profile.
                                    </p>
                                </div>
                            )}
                        </div>

                        <div className={`${selectorPanel} space-y-5`}>
                            <div>
                                <p className="text-xs font-medium uppercase tracking-[0.24em] text-slate-500">
                                    Actions
                                </p>
                                <div className="grid gap-4 mt-4 md:grid-cols-3">
                                    <InfoCard
                                        title="Company header"
                                        description="Uses the organization name, phone, address, and email from system settings."
                                        tone="emerald"
                                    />
                                    <InfoCard
                                        title="Attendance annotations"
                                        description="Late, overtime, half-day, and approved leave codes are shown directly in the report."
                                        tone="sky"
                                    />
                                    <InfoCard
                                        title="Print ready"
                                        description="Print actions are available inside the preview modal and optimized for a clean single-page A4 DTR."
                                        tone="amber"
                                    />
                                </div>
                            </div>

                            <div className="flex flex-wrap gap-3">
                                <div className="min-w-[180px]">
                                    <Select
                                        value={reportRange}
                                        onValueChange={setReportRange}
                                    >
                                        <SelectTrigger className="h-11 rounded-2xl border-slate-200/70 bg-white/80 text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-200">
                                            <SelectValue placeholder="Select range" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="first_half">
                                                1-15
                                            </SelectItem>
                                            <SelectItem value="second_half">
                                                16-end
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <Button
                                    type="button"
                                    onClick={() => void generateReport()}
                                    disabled={generatingReport}
                                    className="px-5 text-white h-11 rounded-2xl bg-emerald-500 hover:bg-emerald-400"
                                >
                                    <RefreshCcw
                                        className={
                                            generatingReport
                                                ? "animate-spin"
                                                : ""
                                        }
                                    />
                                    {generatingReport
                                        ? "Generating..."
                                        : "Generate report"}
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={openCurrentPreview}
                                    disabled={!reportData?.employees?.length}
                                    className="px-5 h-11 rounded-2xl border-slate-200/70 bg-white/80 text-slate-700 hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
                                >
                                    <Eye />
                                    Open preview
                                </Button>
                            </div>

                            <div className="p-4 border rounded-2xl border-slate-200/70 bg-slate-50/80 dark:border-white/10 dark:bg-slate-950/40">
                                <p className="text-sm font-semibold text-slate-950 dark:text-white">
                                    Generated reports
                                </p>
                                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                                    Open any recently generated DTR in a modal
                                    preview.
                                </p>

                                {reportHistory.length ? (
                                    <div className="grid gap-3 pr-1 mt-4 overflow-y-auto max-h-72">
                                        {reportHistory.map((entry) => (
                                            <button
                                                key={entry.id}
                                                type="button"
                                                onClick={() =>
                                                    openHistoryPreview(entry)
                                                }
                                                className="flex items-center justify-between gap-4 px-4 py-3 text-left transition border rounded-2xl border-slate-200/70 bg-white/90 hover:border-emerald-300/70 hover:bg-emerald-50/70 dark:border-white/10 dark:bg-white/5 dark:hover:border-emerald-400/30 dark:hover:bg-emerald-500/10"
                                            >
                                                <div className="min-w-0">
                                                    <p className="text-sm font-medium truncate text-slate-950 dark:text-white">
                                                        {entry.periodLabel}
                                                    </p>
                                                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                                        {entry.employeeSummary}
                                                    </p>
                                                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                                        Generated{" "}
                                                        {formatDateTime(
                                                            entry.generatedAt,
                                                            displayTimezone,
                                                        )}
                                                    </p>
                                                </div>
                                                <span className="inline-flex items-center justify-center w-10 h-10 border shrink-0 rounded-2xl border-slate-200/70 bg-slate-50 text-slate-600 dark:border-white/10 dark:bg-slate-950/70 dark:text-slate-300">
                                                    <Eye className="w-4 h-4" />
                                                </span>
                                            </button>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="px-4 py-6 mt-4 text-sm border border-dashed rounded-2xl border-slate-300/70 bg-white/70 text-slate-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-400">
                                        Generated reports will appear here after
                                        you create your first DTR.
                                    </div>
                                )}
                            </div>
                        </div>
                    </section>
                </CardContent>
            </Card>

            <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
                <DialogContent className="max-h-[98vh] max-w-[calc(100vw-1rem)] gap-0 overflow-hidden border-slate-200/70 bg-white p-0 sm:max-w-[98vw] dark:border-white/10 dark:bg-slate-950">
                    <DialogHeader className="px-6 pt-6 pb-5 text-left border-b border-slate-200/70 dark:border-white/10">
                        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                            <div>
                                <DialogTitle className="text-slate-950 dark:text-white">
                                    {previewState?.title ?? "DTR Preview"}
                                </DialogTitle>
                                <DialogDescription className="mt-2 text-slate-600 dark:text-slate-300">
                                    {previewState?.description ??
                                        "Review the selected generated DTR report."}
                                </DialogDescription>
                            </div>
                            <div className="flex flex-wrap gap-3 mr-10">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => void handleDownloadPdf()}
                                    disabled={
                                        !previewState?.report?.employees?.length ||
                                        downloadingPdf
                                    }
                                    className="h-10 px-4 rounded-2xl border-slate-200/70 bg-white/90 text-slate-700 hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
                                >
                                    <Download />
                                    {downloadingPdf
                                        ? "Generating..."
                                        : "Download PDF"}
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={handlePrintDtr}
                                    disabled={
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
                        {previewState?.report ? (
                            <div
                                ref={modalReportRef}
                                className="mx-auto inline-block w-[1123px] min-w-[1123px] max-w-[1123px] shrink-0 bg-white print:m-0 print:block print:w-[297mm] print:min-w-0 print:max-w-[297mm]"
                            >
                                <DtrReportPreview
                                    report={previewState.report}
                                    company={systemSettings}
                                    timezone={displayTimezone}
                                />
                            </div>
                        ) : null}
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}

function buildHistoryEntry(report) {
    const employeeNames = (report?.employees ?? [])
        .map((item) => item.employee?.full_name)
        .filter(Boolean);
    const visibleNames = employeeNames.slice(0, 3).join(", ");
    const remainingCount = Math.max(employeeNames.length - 3, 0);

    return {
        id: [
            report?.generated_at,
            report?.period?.start_date,
            report?.period?.end_date,
            employeeNames.join("|"),
        ].join("::"),
        generatedAt: report?.generated_at,
        periodLabel: report?.period?.label ?? "Generated DTR Report",
        employeeSummary: remainingCount
            ? `${visibleNames} +${remainingCount} more`
            : visibleNames || "No employees",
        report,
    };
}

function buildPdfFilename(report) {
    const startDate = report?.period?.start_date ?? "start";
    const endDate = report?.period?.end_date ?? "end";
    const employeeLabel =
        report?.employees?.length === 1
            ? report.employees[0]?.employee?.employee_code ||
              report.employees[0]?.employee?.full_name ||
              "employee"
            : `${report?.employees?.length ?? 0}-employees`;

    return `dtr-${employeeLabel}-${startDate}-to-${endDate}.pdf`;
}

function buildPrintDocumentTitle(report) {
    return buildPdfFilename(report).replace(/\.pdf$/i, "");
}

function buildEffectiveReportFilters(filters, reportRange) {
    const baseDate = new Date(`${filters.start_date}T00:00:00`);

    if (Number.isNaN(baseDate.getTime())) {
        return filters;
    }

    const year = baseDate.getFullYear();
    const month = baseDate.getMonth();
    const lastDayOfMonth = new Date(year, month + 1, 0).getDate();
    const startDay = reportRange === "second_half" ? 16 : 1;
    const endDay = reportRange === "second_half" ? lastDayOfMonth : 15;

    return {
        ...filters,
        start_date: formatDateParts(year, month + 1, startDay),
        end_date: formatDateParts(year, month + 1, endDay),
    };
}

function formatDateParts(year, month, day) {
    return [
        year,
        String(month).padStart(2, "0"),
        String(day).padStart(2, "0"),
    ].join("-");
}

function InfoCard({ title, description, tone }) {
    const tones = {
        emerald:
            "border-emerald-300/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200",
        sky: "border-sky-300/30 bg-sky-500/10 text-sky-700 dark:text-sky-200",
        amber: "border-amber-300/30 bg-amber-500/10 text-amber-700 dark:text-amber-200",
    };

    return (
        <div className={`rounded-2xl border p-4 ${tones[tone]}`}>
            <p className="text-sm font-medium">{title}</p>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                {description}
            </p>
        </div>
    );
}
