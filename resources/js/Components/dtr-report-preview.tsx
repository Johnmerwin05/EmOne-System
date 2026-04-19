// @ts-nocheck
import { Badge } from "@/Components/ui/badge";
import { formatDateTime, formatMinutes } from "@/lib/utils";

export const DTR_REPORT_DOCUMENT_STYLES = `
    @page {
        size: A4 landscape;
        margin: 0;
    }

    @media print {
        html,
        body {
            background: #ffffff;
            margin: 0;
            padding: 0;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
            -webkit-text-size-adjust: 100%;
        }
    }
`;

const rootClassName =
    "grid w-[1123px] min-w-[1123px] max-w-[1123px] gap-5 bg-transparent print:w-[297mm] print:min-w-0 print:max-w-[297mm] print:gap-0";

const sheetClassName =
    "mx-auto flex h-[794px] min-h-[814px] w-[1123px] min-w-[1123px] max-w-[1123px] flex-col overflow-hidden border border-slate-200 bg-white px-8 py-6 text-slate-900 shadow-[0_24px_70px_rgba(15,23,42,0.12)] [break-inside:avoid] print:m-0 print:h-[210mm] print:min-h-[210mm] print:w-[297mm] print:min-w-0 print:max-w-[297mm] print:overflow-hidden print:rounded-none print:border-none print:px-[10mm] print:py-[10mm] print:shadow-none print:[page-break-after:always] print:[break-inside:avoid]";

const smallLabelClassName =
    "text-[9px] font-semibold uppercase tracking-[0.16em] text-slate-500 print:text-[6pt] print:pb-2";

const metaLabelClassName =
    "text-[9px] font-medium uppercase tracking-[0.14em] text-slate-500 print:text-[7pt]";

const metaValueClassName =
    "mt-1 text-[12px] font-semibold leading-[1.25] text-slate-900 print:text-[8.5pt]";

const tableHeaderClassName =
    "border-b border-slate-200 bg-slate-100/95 px-2.5 py-2 text-left text-[9px] font-semibold uppercase tracking-[0.08em] text-slate-600 print:px-[5pt] print:py-[4pt] print:text-[6.6pt]";

const tableCellClassName =
    "border-b border-slate-200 px-2.5 py-[7px] text-[10.5px] leading-[1.2] text-slate-700 print:px-[5pt] print:text-[7pt]";

const legendCardClassName =
    "rounded-2xl px-3 py-2 print:rounded-[8pt] print:px-[5pt] print:pb-[2pt]";

const signatureBlockClassName =
    "flex w-full max-w-[220px] min-w-0 flex-col items-center justify-end print:max-w-[150pt]";
const LEAVE_EQUIVALENT_MINUTES = 8 * 60;
const FIXED_HOLIDAY_WORKED_MINUTES = 8 * 60;

export function DtrReportPreview({ report, company, timezone = "UTC" }) {
    if (!report?.employees?.length) {
        return null;
    }

    return (
        <div className={rootClassName}>
            <style>{DTR_REPORT_DOCUMENT_STYLES}</style>
            {report.employees.map((item, index) => (
                <article
                    key={item.employee.id}
                    className={sheetClassName}
                    style={
                        index === report.employees.length - 1
                            ? undefined
                            : {
                                  pageBreakAfter: "always",
                                  breakAfter: "page",
                              }
                    }
                >
                    <header className="pb-4 border-b border-slate-200">
                        <div className="flex items-start justify-between gap-6">
                            <div className="flex-1 min-w-0">
                                <p className="text-[20px] font-bold tracking-[0.01em] text-slate-950 print:text-[15pt]">
                                    {company?.company_name || "Company Name"}
                                </p>
                                <div className="mt-1.5 space-y-1 text-[11px] leading-[1.35] text-slate-600 print:text-[7.8pt]">
                                    <p>
                                        {company?.company_address ||
                                            "Company address is not set."}
                                    </p>
                                    <p>
                                        {company?.company_email || "-"}
                                        {" | "}
                                        {company?.company_phone || "-"}
                                    </p>
                                </div>
                            </div>

                            <div className="text-right shrink-0">
                                <p className={smallLabelClassName}>
                                    Daily Time Record
                                </p>
                                <h1 className="mt-1.5 text-[24px] font-bold leading-none text-slate-950 print:text-[17pt]">
                                    DTR
                                </h1>
                                <p className="mt-2 text-[10px] text-slate-500 print:text-[7.5pt]">
                                    Generated{" "}
                                    {formatDateTime(
                                        report.generated_at,
                                        timezone,
                                    )}
                                </p>
                            </div>
                        </div>

                        <div className="mt-4 grid grid-cols-4 gap-x-6 gap-y-3 print:mt-[10pt] print:gap-x-[12pt] print:gap-y-[6pt]">
                            <MetaField
                                label="Employee Name"
                                value={item.employee.full_name}
                            />
                            <MetaField
                                label="Date Range"
                                value={report.period?.label || "-"}
                            />
                            <MetaField
                                label="Department / Section"
                                value={buildDepartmentSectionLabel(
                                    item.employee,
                                )}
                            />
                            <MetaField
                                label="Position"
                                value={item.employee.position || "-"}
                            />
                        </div>
                    </header>

                    <section className="flex-1 mt-4">
                        <div className="overflow-hidden rounded-2xl border border-slate-200 print:rounded-[10pt]">
                            <table className="w-full border-collapse table-fixed">
                                <thead>
                                    <tr>
                                        <th
                                            style={{ width: "9%" }}
                                            className={tableHeaderClassName}
                                        >
                                            Date
                                        </th>
                                        <th
                                            style={{ width: "5%" }}
                                            className={tableHeaderClassName}
                                        >
                                            Day
                                        </th>
                                        <th
                                            style={{ width: "13%" }}
                                            className={tableHeaderClassName}
                                        >
                                            Schedule
                                        </th>
                                        <th
                                            style={{ width: "7%" }}
                                            className={`${tableHeaderClassName} text-center`}
                                        >
                                            In
                                        </th>
                                        <th
                                            style={{ width: "7%" }}
                                            className={`${tableHeaderClassName} text-center`}
                                        >
                                            Out
                                        </th>
                                        <th
                                            style={{ width: "10%" }}
                                            className={tableHeaderClassName}
                                        >
                                            Leave
                                        </th>
                                        <th
                                            style={{ width: "9%" }}
                                            className={`${tableHeaderClassName} text-right`}
                                        >
                                            Worked Hrs
                                        </th>
                                        <th
                                            style={{ width: "10%" }}
                                            className={`${tableHeaderClassName} text-right`}
                                        >
                                            Holiday Hrs
                                        </th>
                                        <th
                                            style={{ width: "6%" }}
                                            className={`${tableHeaderClassName} text-right`}
                                        >
                                            Late
                                        </th>
                                        <th
                                            style={{ width: "6%" }}
                                            className={`${tableHeaderClassName} text-right`}
                                        >
                                            OT
                                        </th>
                                        <th
                                            style={{ width: "18%" }}
                                            className={tableHeaderClassName}
                                        >
                                            Code
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {item.rows.map((row) => (
                                        <tr key={row.date}>
                                            <td
                                                className={`${tableCellClassName} font-semibold text-slate-900`}
                                            >
                                                {row.date || "-"}
                                            </td>
                                            <td className={tableCellClassName}>
                                                {row.day_name || "-"}
                                            </td>
                                            <td className={tableCellClassName}>
                                                {formatSchedule(row.schedule)}
                                            </td>
                                            <td
                                                className={`${tableCellClassName} text-center`}
                                            >
                                                {formatClockTime(
                                                    row.clock_in_at,
                                                    timezone,
                                                )}
                                            </td>
                                            <td
                                                className={`${tableCellClassName} text-center`}
                                            >
                                                {formatClockTime(
                                                    row.clock_out_at,
                                                    timezone,
                                                )}
                                            </td>
                                            <td className={tableCellClassName}>
                                                {formatLeaveValue(row.leave)}
                                            </td>
                                            <td
                                                className={`${tableCellClassName} text-right font-semibold text-slate-900`}
                                            >
                                                {formatWorkedHoursValue(row)}
                                            </td>
                                            <td
                                                className={`${tableCellClassName} text-right font-semibold text-slate-900`}
                                            >
                                                {formatHolidayWorkedHoursValue(
                                                    row,
                                                )}
                                            </td>
                                            <td
                                                className={`${tableCellClassName} text-right`}
                                            >
                                                {formatHoursValue(
                                                    row.late_minutes,
                                                )}
                                            </td>
                                            <td
                                                className={`${tableCellClassName} text-right`}
                                            >
                                                {formatHoursValue(
                                                    row.overtime_minutes,
                                                )}
                                            </td>
                                            <td className={tableCellClassName}>
                                                {renderAnnotationBadges(row)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot>
                                    <tr className="bg-slate-50/90">
                                        <td
                                            colSpan={6}
                                            className={`${tableCellClassName} border-b-0 text-right font-semibold uppercase tracking-[0.08em] text-slate-600`}
                                        >
                                            Total Hours
                                        </td>
                                        <td
                                            className={`${tableCellClassName} border-b-0 text-right text-[11px] font-bold text-slate-950 print:text-[7.4pt]`}
                                        >
                                            {formatWorkedHoursMinutes(
                                                sumWorkedMinutes(item.rows),
                                            )}
                                        </td>
                                        <td
                                            className={`${tableCellClassName} border-b-0 text-right text-[11px] font-bold text-slate-950 print:text-[7.4pt]`}
                                        >
                                            {formatWorkedHoursMinutes(
                                                sumHolidayWorkedMinutes(
                                                    item.rows,
                                                ),
                                            )}
                                        </td>
                                        <td
                                            className={`${tableCellClassName} border-b-0 text-right text-[11px] font-bold text-slate-950 print:text-[7.4pt]`}
                                        >
                                            {formatWorkedHoursMinutes(
                                                sumMinutes(
                                                    item.rows,
                                                    "late_minutes",
                                                ),
                                            )}
                                        </td>
                                        <td
                                            className={`${tableCellClassName} border-b-0 text-right text-[11px] font-bold text-slate-950 print:text-[7.4pt]`}
                                        >
                                            {formatWorkedHoursMinutes(
                                                sumMinutes(
                                                    item.rows,
                                                    "overtime_minutes",
                                                ),
                                            )}
                                        </td>
                                        <td
                                            className={`${tableCellClassName} border-b-0`}
                                        />
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                    </section>

                    <section className="mt-2">
                        <LegendCard items={buildLegendItems(report.legend)} />
                    </section>

                    {/* <section className="mt-auto flex justify-center pt-2 pb-1 print:pt-[8pt] print:pb-0">
                        <div className="grid w-full max-w-[500px] grid-cols-2 gap-8 print:max-w-[360pt] print:gap-[24pt]">
                            <SignatureBlock
                                label="Employee Signature"
                                value={item.employee.full_name}
                            />
                            <SignatureBlock
                                label="Approver Signature"
                                value="Supervisor / Manager / HR"
                            />
                        </div>
                    </section> */}
                </article>
            ))}
        </div>
    );
}

function MetaField({ label, value }) {
    return (
        <div>
            <p className={metaLabelClassName}>{label}</p>
            <p className={metaValueClassName}>{value || "-"}</p>
        </div>
    );
}

function LegendCard({ items }) {
    return (
        <div className={legendCardClassName}>
            <p className={smallLabelClassName}>Legend</p>
            <div className="mt-1.5 grid grid-cols-4 gap-x-3 gap-y-1.5 print:mt-[1pt] print:gap-x-[6pt] print:gap-y-[3pt]">
                {items.length ? (
                    items.map((item) => (
                        <div
                            key={`${item.code}-${item.label}`}
                            className="flex items-start gap-1.5 text-[9px] leading-[1.1] text-slate-700 last:border-b-0 last:pb-0 print:gap-[3pt] print:pb-1 print:text-[5.5pt] print:leading-[1.02]"
                        >
                            <LegendBadge item={item} />
                            <span className="flex-1 min-w-0 text-slate-700">
                                {item.label || item.description || "-"}
                            </span>
                        </div>
                    ))
                ) : (
                    <p className="col-span-2 text-[12px] text-slate-500 print:text-[8pt]">
                        -
                    </p>
                )}
            </div>
        </div>
    );
}

function SignatureBlock({ label, value }) {
    return (
        <div className={signatureBlockClassName}>
            <div className="h-8 w-full border-b border-slate-400 print:h-[24pt]" />
            <p className="mt-1 w-full text-center text-[9px] font-semibold uppercase tracking-[0.12em] text-slate-600 print:mt-[6pt] print:text-[7pt]">
                {label}
            </p>
            <p className="mt-0.5 w-full text-center text-[9px] leading-tight text-slate-500 print:text-[7pt]">
                {value}
            </p>
        </div>
    );
}

function buildDepartmentSectionLabel(employee) {
    const parts = [employee?.department, employee?.section].filter(Boolean);

    return parts.length ? parts.join(" / ") : "-";
}

function formatSchedule(schedule) {
    if (!schedule) {
        return "-";
    }

    if (schedule.time_in && schedule.time_out) {
        return `${schedule.time_in} - ${schedule.time_out}`;
    }

    return schedule.time_in || schedule.time_out || "-";
}

function formatClockTime(value, timezone) {
    if (!value) {
        return "-";
    }

    return new Intl.DateTimeFormat("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone: timezone,
    }).format(new Date(value));
}

function formatHoursValue(value) {
    if (value === null || value === undefined || value === "") {
        return "-";
    }

    return formatPointMinutes(value);
}

function formatLeaveValue(leave) {
    if (!leave?.code) {
        return <span className="text-slate-500">-</span>;
    }

    return (
        <div className="font-medium truncate text-slate-900">{leave.code}</div>
    );
}

function renderAnnotationBadges(row) {
    const uniqueItems = buildRowAnnotationItems(row)
        .filter((item) => item?.code && !isLeaveLegendItem(item))
        .filter((item) => `${item?.code || ""}`.toUpperCase() !== "OT")
        .filter((item, index, items) => {
            const key = `${item.code}`;

            return (
                index ===
                items.findIndex((candidate) => `${candidate.code}` === key)
            );
        });

    if (!uniqueItems.length) {
        return <span className="text-slate-500">-</span>;
    }

    return (
        <div className="flex flex-wrap gap-1.5">
            {uniqueItems.map((item) => (
                <LegendBadge
                    key={`${item.code || item.label}-${item.label}`}
                    item={item}
                    compact
                />
            ))}
        </div>
    );
}

function buildLegendItems(legend) {
    const seen = new Set();
    const items = Array.isArray(legend) ? [...legend] : [];

    if (!items.some((item) => `${item?.code || ""}`.toUpperCase() === "NWS")) {
        items.push({
            code: "NWS",
            label: "No Work Schedule",
            description:
                "Attendance exists for a day without an assigned work schedule.",
            tone: "secondary",
        });
    }

    return items
        .filter((item) => item?.code)
        .filter((item) => {
            const key = `${item.code}`;

            if (seen.has(key)) {
                return false;
            }

            seen.add(key);
            return true;
        })
        .sort((left, right) => `${left.code}`.localeCompare(`${right.code}`));
}

function buildRowAnnotationItems(row) {
    const items = Array.isArray(row?.annotations) ? [...row.annotations] : [];
    const hasAttendance = Boolean(row?.clock_in_at || row?.clock_out_at);
    const hasSchedule = Boolean(
        row?.schedule?.time_in || row?.schedule?.time_out,
    );

    if (
        hasAttendance &&
        !hasSchedule &&
        !items.some((item) => `${item?.code || ""}`.toUpperCase() === "NWS")
    ) {
        items.push({
            code: "NWS",
            label: "No Work Schedule",
            tone: "secondary",
        });
    }

    return items;
}

function sumWorkedMinutes(rows) {
    return (rows || []).reduce(
        (sum, row) => sum + (resolveWorkedMinutes(row) ?? 0),
        0,
    );
}

function sumMinutes(rows, field) {
    return (rows || []).reduce(
        (sum, row) => sum + Math.max(Number(row?.[field]) || 0, 0),
        0,
    );
}

function sumHolidayWorkedMinutes(rows) {
    return (rows || []).reduce(
        (sum, row) =>
            sum + Math.max(Number(row?.holiday_actual_worked_minutes) || 0, 0),
        0,
    );
}

function resolveWorkedMinutes(row) {
    if (usesFixedHolidayWorkedHours(row)) {
        return FIXED_HOLIDAY_WORKED_MINUTES;
    }

    if (row?.leave) {
        const leaveMinutes = Math.max(
            Number(row?.leave?.minutes ?? LEAVE_EQUIVALENT_MINUTES) || 0,
            0,
        );
        const actualMinutes =
            row?.worked_minutes !== null && row?.worked_minutes !== undefined
                ? Math.max(Number(row.worked_minutes) || 0, 0)
                : null;

        if (actualMinutes !== null && actualMinutes > 0) {
            return actualMinutes + (row?.leave?.is_partial ? leaveMinutes : 0);
        }

        return leaveMinutes;
    }

    if (row?.worked_minutes !== null && row?.worked_minutes !== undefined) {
        return Math.max(Number(row.worked_minutes) || 0, 0);
    }

    if (!row?.clock_in_at || !row?.clock_out_at) {
        return null;
    }

    const clockIn = new Date(row.clock_in_at);
    const clockOut = new Date(row.clock_out_at);

    if (
        Number.isNaN(clockIn.getTime()) ||
        Number.isNaN(clockOut.getTime()) ||
        clockOut <= clockIn
    ) {
        return null;
    }

    const rawMinutes = Math.round(
        (clockOut.getTime() - clockIn.getTime()) / 60000,
    );
    const breakMinutes = Math.max(
        Number(
            row?.break_minutes ??
                row?.break_duration_minutes ??
                row?.break_total_minutes ??
                0,
        ) || 0,
        0,
    );

    return Math.max(rawMinutes - breakMinutes, 0);
}

function formatWorkedHoursValue(row) {
    return formatWorkedHoursMinutes(resolveWorkedMinutes(row));
}

function formatHolidayWorkedHoursValue(row) {
    return formatWorkedHoursMinutes(row?.holiday_actual_worked_minutes);
}

function usesFixedHolidayWorkedHours(row) {
    return [
        "regular_holiday",
        "special_non_working_holiday",
        "company_holiday",
    ].includes(`${row?.day_classification || ""}`);
}

function formatWorkedHoursMinutes(minutes) {
    if (minutes === null || minutes === undefined || minutes === "") {
        return "-";
    }

    return formatPointMinutes(minutes);
}

function isLeaveLegendItem(item) {
    const tone = `${item?.tone || ""}`.toLowerCase();
    const code = `${item?.code || ""}`.toLowerCase();
    const label = `${item?.label || ""}`.toLowerCase();
    const description = `${item?.description || ""}`.toLowerCase();

    return (
        tone.includes("leave") ||
        code.includes("leave") ||
        label.includes("leave") ||
        description.includes("leave")
    );
}

function LegendBadge({ item, compact = false }) {
    const variant = getBadgeVariant(item);
    const badgeLabel = item?.code || "-";

    return (
        <Badge
            variant={variant}
            className={
                compact
                    ? "px-1.5 py-0.5 text-[8px] leading-[1.05] print:px-[3pt] print:py-0 print:text-[5pt]"
                    : "px-1.5 py-0.5 text-[8.5px] leading-[1.05] print:px-[3pt] print:py-[0.5pt] print:text-[5.4pt]"
            }
        >
            {badgeLabel}
        </Badge>
    );
}

function getBadgeVariant(item) {
    const tone = `${item?.tone || ""}`.toLowerCase();
    const label = `${item?.label || ""}`.toLowerCase();
    const code = `${item?.code || ""}`.toLowerCase();

    if (
        tone.includes("leave") ||
        label.includes("leave") ||
        code.includes("lv")
    ) {
        return "success";
    }

    if (tone.includes("late")) {
        return "warning";
    }

    if (tone.includes("holiday-regular") || code === "rh") {
        return "destructive";
    }

    if (tone.includes("holiday-special") || code === "snwh") {
        return "warning";
    }

    if (tone.includes("holiday-working") || code === "swh") {
        return "secondary";
    }

    if (tone.includes("working-day") || code === "rwd") {
        return "success";
    }

    if (tone.includes("weekend") || code === "we") {
        return "outline";
    }

    if (tone.includes("company-holiday") || code === "ch") {
        return "destructive";
    }

    if (tone.includes("company-event") || code === "ce") {
        return "secondary";
    }

    if (tone.includes("overtime") || code.includes("ot")) {
        return "secondary";
    }

    if (tone.includes("half")) {
        return "outline";
    }

    return "default";
}

function formatPointMinutes(minutes) {
    const numericMinutes = Number(minutes);

    if (!Number.isFinite(numericMinutes) || numericMinutes <= 0) {
        return "-";
    }

    return formatTruncatedPointValue(numericMinutes / 60);
}

function formatTruncatedPointValue(value) {
    const factor = 100;
    const truncated = Math.trunc(value * factor) / factor;

    return truncated.toFixed(2);
}
