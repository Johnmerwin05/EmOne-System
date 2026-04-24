// @ts-nocheck
import { formatCurrency, formatDateTime } from "@/lib/utils";

export const PAYSLIP_DOCUMENT_STYLES = `
@page {
  size: A4 portrait;
  margin: 12mm;
}

@media print {
  html, body {
    background: #ffffff !important;
  }
}
`;

export function PayslipPreview({
    payslip,
    company,
    timezone = "UTC",
}) {
    const employee = payslip?.employee ?? {};
    const run = payslip?.run ?? {};
    const payload = payslip?.payload ?? {};
    const totals = payload?.totals ?? {};
    const earnings = payload?.earnings ?? {};
    const deductions = payload?.deductions ?? [];
    const attendance = payload?.attendance?.summary ?? {};
    const item = payslip?.item ?? {};

    return (
        <article className="min-h-[297mm] w-[210mm] bg-white px-[14mm] py-[12mm] text-slate-950">
            <header className="border-b border-slate-300 pb-5">
                <div className="flex items-start justify-between gap-6">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-emerald-700">
                            Payroll document
                        </p>
                        <h1 className="mt-2 text-3xl font-semibold">
                            Payslip
                        </h1>
                        <p className="mt-2 max-w-xl text-sm text-slate-600">
                            Employee earnings, deductions, attendance-derived
                            totals, and payroll run references for the selected
                            cutoff period.
                        </p>
                    </div>
                    <div className="rounded-3xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-right">
                        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-emerald-700">
                            Payslip no.
                        </p>
                        <p className="mt-2 text-sm font-semibold text-slate-950">
                            {payslip?.payslip_number ?? "N/A"}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                            Issued {formatDateTime(payslip?.issued_at, timezone)}
                        </p>
                    </div>
                </div>

                <div className="mt-5 grid gap-4 md:grid-cols-2">
                    <InfoBlock
                        title="Company"
                        rows={[
                            [company?.company_name ?? "Company", company?.company_phone ?? "No phone"],
                            [company?.company_address ?? "No address", company?.company_email ?? "No email"],
                        ]}
                    />
                    <InfoBlock
                        title="Employee"
                        rows={[
                            [employee?.full_name ?? "N/A", employee?.employee_code ?? "N/A"],
                            [employee?.department ?? "No department", employee?.section ?? "No section"],
                            [employee?.position ?? "No position", run?.run_number ?? "No run number"],
                        ]}
                    />
                </div>
            </header>

            <section className="grid gap-4 border-b border-slate-200 py-5 md:grid-cols-4">
                <MetricCard label="Gross pay" value={totals?.gross_pay} tone="slate" />
                <MetricCard label="Deductions" value={totals?.deductions_total} tone="amber" />
                <MetricCard label="Net pay" value={totals?.net_pay} tone="emerald" />
                <MetricCard label="Salary basis" value={item?.salary} tone="sky" />
            </section>

            <section className="grid gap-5 py-5 md:grid-cols-[1.05fr_0.95fr]">
                <div className="space-y-5">
                    <TableCard
                        title="Payroll period"
                        rows={[
                            ["Period label", payload?.period?.label ?? "N/A"],
                            ["Start date", run?.period_start ?? payload?.period?.start_date ?? "N/A"],
                            ["End date", run?.period_end ?? payload?.period?.end_date ?? "N/A"],
                            ["Cutoff", run?.cutoff_key ?? payload?.period?.cutoff_key ?? "N/A"],
                            ["Batch name", run?.batch_name ?? "N/A"],
                        ]}
                    />
                    <TableCard
                        title="Rates"
                        rows={[
                            ["Monthly salary", formatCurrency(item?.salary ?? 0)],
                            ["Daily rate", formatCurrency(item?.daily_rate ?? 0)],
                            ["Hourly rate", formatCurrency(item?.hourly_rate ?? 0)],
                        ]}
                    />
                    <MoneyTable
                        title="Earnings breakdown"
                        rows={[
                            ["Regular pay", earnings?.regular_pay ?? item?.regular_pay],
                            ["Overtime pay", earnings?.overtime_pay ?? item?.overtime_pay],
                            ["Holiday pay", earnings?.holiday_pay ?? item?.holiday_pay],
                            ["Gross pay", totals?.gross_pay ?? item?.gross_pay],
                        ]}
                    />
                </div>

                <div className="space-y-5">
                    <MoneyTable
                        title="Deductions breakdown"
                        rows={(deductions ?? []).map((deduction) => [
                            `${deduction?.name ?? deduction?.code} (${deduction?.code ?? "N/A"})`,
                            deduction?.employee_share ?? 0,
                        ])}
                        emptyLabel="No deductions recorded for this payslip."
                        footerLabel="Total deductions"
                        footerValue={totals?.deductions_total ?? item?.deductions_total}
                    />
                    <TableCard
                        title="Attendance summary"
                        rows={[
                            ["Regular minutes", String(attendance?.regular_minutes ?? 0)],
                            ["Overtime minutes", String(attendance?.overtime_minutes ?? 0)],
                            ["Holiday pay amount", formatCurrency(attendance?.holiday_pay_amount ?? 0)],
                            ["Holiday OT amount", formatCurrency(attendance?.holiday_overtime_amount ?? 0)],
                        ]}
                    />
                </div>
            </section>

            <section className="border-t border-slate-200 pt-5">
                <div className="grid gap-5 md:grid-cols-2">
                    <div className="rounded-[24px] border border-slate-200 bg-slate-50 p-4">
                        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
                            Net pay release
                        </p>
                        <p className="mt-3 text-3xl font-semibold text-emerald-700">
                            {formatCurrency(totals?.net_pay ?? item?.net_pay ?? 0)}
                        </p>
                        <p className="mt-2 text-sm text-slate-600">
                            Final employee take-home pay after mandatory
                            payroll deductions.
                        </p>
                    </div>
                    <div className="grid gap-3">
                        <SignatureLine label="Prepared by" value={run?.run_number ?? "Payroll run"} />
                        <SignatureLine label="Received by" value={employee?.full_name ?? "Employee"} />
                    </div>
                </div>
            </section>
        </article>
    );
}

function InfoBlock({ title, rows = [] }) {
    return (
        <div className="rounded-[24px] border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
                {title}
            </p>
            <div className="mt-3 space-y-2 text-sm">
                {rows.map(([left, right], index) => (
                    <div
                        key={`${title}-${index}`}
                        className="flex items-start justify-between gap-4"
                    >
                        <span className="font-medium text-slate-950">{left}</span>
                        <span className="text-right text-slate-500">{right}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}

function MetricCard({ label, value, tone }) {
    const tones = {
        slate: "border-slate-200 bg-slate-50 text-slate-950",
        amber: "border-amber-200 bg-amber-50 text-amber-900",
        emerald: "border-emerald-200 bg-emerald-50 text-emerald-900",
        sky: "border-sky-200 bg-sky-50 text-sky-900",
    };

    return (
        <div className={`rounded-[24px] border p-4 ${tones[tone]}`}>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] opacity-70">
                {label}
            </p>
            <p className="mt-3 text-xl font-semibold">{formatCurrency(Number(value || 0))}</p>
        </div>
    );
}

function TableCard({ title, rows = [] }) {
    return (
        <div className="rounded-[24px] border border-slate-200 bg-white p-4">
            <p className="text-sm font-semibold text-slate-950">{title}</p>
            <div className="mt-3 space-y-2">
                {rows.map(([label, value], index) => (
                    <div
                        key={`${title}-${index}`}
                        className="flex items-center justify-between gap-4 rounded-2xl bg-slate-50 px-3 py-2 text-sm"
                    >
                        <span className="text-slate-500">{label}</span>
                        <span className="text-right font-medium text-slate-950">
                            {value}
                        </span>
                    </div>
                ))}
            </div>
        </div>
    );
}

function MoneyTable({
    title,
    rows = [],
    emptyLabel = "No rows available.",
    footerLabel,
    footerValue,
}) {
    return (
        <div className="rounded-[24px] border border-slate-200 bg-white p-4">
            <p className="text-sm font-semibold text-slate-950">{title}</p>
            <div className="mt-3 space-y-2">
                {rows.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 px-4 py-4 text-sm text-slate-500">
                        {emptyLabel}
                    </div>
                ) : (
                    rows.map(([label, value], index) => (
                        <div
                            key={`${title}-${index}`}
                            className="flex items-center justify-between gap-4 rounded-2xl bg-slate-50 px-3 py-2 text-sm"
                        >
                            <span className="text-slate-600">{label}</span>
                            <span className="font-semibold text-slate-950">
                                {formatCurrency(Number(value || 0))}
                            </span>
                        </div>
                    ))
                )}
            </div>
            {footerLabel ? (
                <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-3 text-sm">
                    <span className="font-medium text-slate-600">{footerLabel}</span>
                    <span className="text-base font-semibold text-slate-950">
                        {formatCurrency(Number(footerValue || 0))}
                    </span>
                </div>
            ) : null}
        </div>
    );
}

function SignatureLine({ label, value }) {
    return (
        <div className="rounded-[24px] border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
                {label}
            </p>
            <div className="mt-8 border-b border-slate-300 pb-2 text-sm font-medium text-slate-950">
                {value}
            </div>
        </div>
    );
}
