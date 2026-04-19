// @ts-nocheck
import { Head } from "@inertiajs/react";
import { LoaderCircle, Pencil, RefreshCcw, Save, ShieldCheck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Button } from "@/Components/ui/button";
import { DatePicker } from "@/Components/ui/date-picker";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/Components/ui/dialog";
import { Input } from "@/Components/ui/input";
import { Pagination, PaginationContent, PaginationEllipsis, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from "@/Components/ui/pagination";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/Components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/Components/ui/table";
import { TimePicker } from "@/Components/ui/time-picker";
import { buildPagination } from "@/lib/pagination";
import { toast } from "@/lib/toast";
import { formatDateTime, formatMinutes } from "@/lib/utils";
import { ManagementWorkspaceShell, SectionCard } from "@/Pages/HRIS/shared";
import { fetchAttendanceManagementLogs, updateAttendanceManagementLog } from "@/services/attendance-management";

const ALL_VALUE = "__all__";
const INITIAL_META = { current_page: 1, last_page: 1, per_page: 10, total: 0, from: null, to: null };

export default function AttendanceManagementLogs({ options, initialLogs }) {
    const [logs, setLogs] = useState(initialLogs?.data ?? []);
    const [meta, setMeta] = useState(initialLogs?.meta ?? INITIAL_META);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [filters, setFilters] = useState({
        search: initialLogs?.filters?.search ?? "",
        division: initialLogs?.filters?.division ?? "",
        section: initialLogs?.filters?.section ?? "",
        employee_id: initialLogs?.filters?.employee_id ? String(initialLogs.filters.employee_id) : "",
        status: initialLogs?.filters?.status ?? "",
        start_date: initialLogs?.filters?.start_date ?? "",
        end_date: initialLogs?.filters?.end_date ?? "",
    });
    const [editOpen, setEditOpen] = useState(false);
    const [editForm, setEditForm] = useState({
        id: null,
        employee_name: "",
        attendance_date: "",
        clock_in_time: "",
        clock_out_time: "",
        timezone: "Asia/Manila",
    });
    const [editErrors, setEditErrors] = useState({});
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        const timeout = window.setTimeout(() => void loadLogs(meta.current_page), 250);
        return () => window.clearTimeout(timeout);
    }, [filters.search, filters.division, filters.section, filters.employee_id, filters.status, filters.start_date, filters.end_date, meta.current_page]);

    const filterSections = useMemo(() => {
        if (!filters.division) return options?.sections ?? [];
        return (options?.sections ?? []).filter((item) => item.division === filters.division);
    }, [filters.division, options?.sections]);

    const paginationItems = useMemo(() => buildPagination(meta.current_page, meta.last_page), [meta.current_page, meta.last_page]);

    async function loadLogs(targetPage = 1) {
        try {
            setLoading(true);
            setError("");
            const response = await fetchAttendanceManagementLogs({
                ...filters,
                employee_id: filters.employee_id || undefined,
                page: targetPage,
                per_page: 10,
            });
            setLogs(response.data);
            setMeta(response.meta);
        } catch {
            setError("Unable to load attendance logs right now.");
        } finally {
            setLoading(false);
        }
    }

    function openEditDialog(log) {
        setEditErrors({});
        setEditForm({
            id: log.id,
            employee_name: log.employee?.full_name ?? "Employee",
            attendance_date: log.attendance_date ?? "",
            clock_in_time: log.clock_in_time ?? "",
            clock_out_time: log.clock_out_time ?? "",
            timezone: log.timezone ?? "Asia/Manila",
        });
        setEditOpen(true);
    }

    async function handleSaveLog() {
        if (!editForm.id) return;
        try {
            setSaving(true);
            setEditErrors({});
            await toast.promise(
                updateAttendanceManagementLog(editForm.id, {
                    attendance_date: editForm.attendance_date,
                    clock_in_time: editForm.clock_in_time || undefined,
                    clock_out_time: editForm.clock_out_time || undefined,
                    timezone: editForm.timezone,
                }),
                {
                    loading: { title: "Updating attendance log", description: "Saving the corrected attendance record." },
                    success: { title: "Attendance log updated", description: "The attendance record is now ready for recalculation." },
                    error: { title: "Update failed", description: "The attendance log could not be saved." },
                },
            );
            setEditOpen(false);
            await loadLogs(meta.current_page);
        } catch (submitError: any) {
            if (submitError?.response?.status === 422) {
                setEditErrors(submitError.response.data.errors || {});
                return;
            }
            toast.error("Unable to update attendance log", { description: "The attendance record could not be updated right now." });
        } finally {
            setSaving(false);
        }
    }

    return (
        <ManagementWorkspaceShell
            title="Attendance Logs"
            description="Review and edit employee attendance records before calculating payroll-ready DTR outputs."
            eyebrow="Attendance workspace"
            breadcrumb={["Attendance Management", "Attendance Logs"]}
        >
            <Head title="Attendance Logs" />
            <section className="grid gap-4 xl:grid-cols-3">
                <SectionCard><Metric label="Tracked logs" value={meta.total} /></SectionCard>
                <SectionCard><Metric label="Current page" value={meta.current_page} /></SectionCard>
                <SectionCard>
                    <div className="flex items-center justify-between gap-4">
                        <Metric label="Access model" value="Edit enabled" />
                        <div className="rounded-2xl border border-white/10 bg-white/5 p-3"><ShieldCheck className="h-5 w-5 text-emerald-300" /></div>
                    </div>
                </SectionCard>
            </section>
            <SectionCard className="p-0">
                <div className="border-b border-white/10 p-5">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                        <div>
                            <p className="text-sm font-medium uppercase tracking-[0.24em] text-emerald-600 dark:text-emerald-300">Attendance review</p>
                            <h2 className="mt-3 text-2xl font-semibold text-slate-950 dark:text-white">Employee attendance logs</h2>
                            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Fix incomplete or invalid attendance records here before running Calculate DTR.</p>
                        </div>
                        <Button type="button" variant="outline" onClick={() => void loadLogs(meta.current_page)} className="h-11 rounded-2xl border-white/10 bg-white/5 text-slate-700 hover:bg-white hover:text-slate-950 dark:text-white dark:hover:bg-white/10 dark:hover:text-white">
                            <RefreshCcw className={loading ? "animate-spin" : ""} />Refresh
                        </Button>
                    </div>
                    <div className="mt-4 grid gap-3 xl:grid-cols-3">
                        <Input value={filters.search} onChange={(event) => updateFilters(setFilters, setMeta, { search: event.target.value })} placeholder="Search employee" className="h-11 rounded-2xl border-white/10 bg-slate-950/50 text-white placeholder:text-slate-500" />
                        <Select value={filters.division || ALL_VALUE} onValueChange={(value) => updateFilters(setFilters, setMeta, { division: value === ALL_VALUE ? "" : value, section: "" })}>
                            <SelectTrigger><SelectValue placeholder="All divisions" /></SelectTrigger>
                            <SelectContent><SelectItem value={ALL_VALUE}>All divisions</SelectItem>{(options?.divisions ?? []).map((division) => <SelectItem key={division} value={division}>{division}</SelectItem>)}</SelectContent>
                        </Select>
                        <Select value={filters.section || ALL_VALUE} onValueChange={(value) => updateFilters(setFilters, setMeta, { section: value === ALL_VALUE ? "" : value })}>
                            <SelectTrigger><SelectValue placeholder="All sections" /></SelectTrigger>
                            <SelectContent><SelectItem value={ALL_VALUE}>All sections</SelectItem>{filterSections.map((section) => <SelectItem key={`${section.division}-${section.name}`} value={section.name}>{section.name}</SelectItem>)}</SelectContent>
                        </Select>
                        <Select value={filters.employee_id || ALL_VALUE} onValueChange={(value) => updateFilters(setFilters, setMeta, { employee_id: value === ALL_VALUE ? "" : value })}>
                            <SelectTrigger><SelectValue placeholder="All employees" /></SelectTrigger>
                            <SelectContent><SelectItem value={ALL_VALUE}>All employees</SelectItem>{(options?.employees ?? []).map((employee) => <SelectItem key={employee.id} value={String(employee.id)}>{employee.full_name}</SelectItem>)}</SelectContent>
                        </Select>
                        <Select value={filters.status || ALL_VALUE} onValueChange={(value) => updateFilters(setFilters, setMeta, { status: value === ALL_VALUE ? "" : value })}>
                            <SelectTrigger><SelectValue placeholder="All statuses" /></SelectTrigger>
                            <SelectContent><SelectItem value={ALL_VALUE}>All statuses</SelectItem><SelectItem value="active">Active</SelectItem><SelectItem value="completed">Completed</SelectItem></SelectContent>
                        </Select>
                        <DatePicker value={filters.start_date} onChange={(value) => updateFilters(setFilters, setMeta, { start_date: value })} className="border-slate-200/70 bg-white/80 text-slate-950 hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-white dark:hover:bg-white/10" />
                        <DatePicker value={filters.end_date} onChange={(value) => updateFilters(setFilters, setMeta, { end_date: value })} className="border-slate-200/70 bg-white/80 text-slate-950 hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-white dark:hover:bg-white/10" />
                    </div>
                </div>
                {error ? <div className="px-5 pt-5"><div className="rounded-2xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-200">{error}</div></div> : null}
                <div className="px-5 pb-2">
                    <Table>
                        <TableHeader><TableRow className="border-slate-200/70 hover:bg-transparent dark:border-white/10"><TableHead className="text-slate-500">Employee</TableHead><TableHead className="text-slate-500">Division</TableHead><TableHead className="text-slate-500">Section</TableHead><TableHead className="text-slate-500">Date</TableHead><TableHead className="text-slate-500">Clock in</TableHead><TableHead className="text-slate-500">Clock out</TableHead><TableHead className="text-slate-500">Worked</TableHead><TableHead className="text-slate-500">Status</TableHead><TableHead className="text-right text-slate-500">Action</TableHead></TableRow></TableHeader>
                        <TableBody>{renderRows({ loading, logs, openEditDialog })}</TableBody>
                    </Table>
                </div>
                <div className="flex items-center justify-between gap-4 border-t border-white/10 px-5 py-4">
                    <p className="text-sm text-slate-400">Showing {meta.from ?? 0} to {meta.to ?? 0} of {meta.total} attendance logs.</p>
                    <Pagination><PaginationContent><PaginationItem><PaginationPrevious href="#" onClick={(event) => handlePage(event, meta, setMeta, meta.current_page - 1)} className={meta.current_page === 1 ? "pointer-events-none opacity-50" : ""} /></PaginationItem>{paginationItems.map((item, index) => <PaginationItem key={`${item}-${index}`}>{item === "ellipsis" ? <PaginationEllipsis /> : <PaginationLink href="#" isActive={item === meta.current_page} onClick={(event) => handlePage(event, meta, setMeta, item)}>{item}</PaginationLink>}</PaginationItem>)}<PaginationItem><PaginationNext href="#" onClick={(event) => handlePage(event, meta, setMeta, meta.current_page + 1)} className={meta.current_page === meta.last_page ? "pointer-events-none opacity-50" : ""} /></PaginationItem></PaginationContent></Pagination>
                </div>
            </SectionCard>
            <Dialog open={editOpen} onOpenChange={setEditOpen}>
                <DialogContent className="max-w-2xl rounded-[2rem] border-slate-200/70 bg-white p-0 dark:border-white/10 dark:bg-slate-950">
                    <DialogHeader className="border-b border-slate-200/70 px-6 pb-5 pt-6 dark:border-white/10">
                        <DialogTitle className="text-slate-950 dark:text-white">Edit attendance log</DialogTitle>
                        <DialogDescription className="text-slate-600 dark:text-slate-300">Update the attendance record for {editForm.employee_name}.</DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 px-6 py-5 md:grid-cols-2">
                        <Field label="Attendance date" error={editErrors.attendance_date?.[0]}><DatePicker value={editForm.attendance_date} onChange={(value) => setEditForm((current) => ({ ...current, attendance_date: value }))} className="border-slate-200/70 bg-white/80 text-slate-950 hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-white dark:hover:bg-white/10" /></Field>
                        <Field label="Timezone"><Input value={editForm.timezone} onChange={(event) => setEditForm((current) => ({ ...current, timezone: event.target.value }))} className="h-11 rounded-2xl" /></Field>
                        <Field label="Clock in" error={editErrors.clock_in_time?.[0]}><TimePicker value={editForm.clock_in_time} onChange={(value) => setEditForm((current) => ({ ...current, clock_in_time: value }))} className="border-slate-200/70 bg-white/80 text-slate-950 hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-white dark:hover:bg-white/10" /></Field>
                        <Field label="Clock out" error={editErrors.clock_out_time?.[0]}><TimePicker value={editForm.clock_out_time} onChange={(value) => setEditForm((current) => ({ ...current, clock_out_time: value }))} className="border-slate-200/70 bg-white/80 text-slate-950 hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-white dark:hover:bg-white/10" /></Field>
                    </div>
                    <DialogFooter className="border-t border-slate-200/70 px-6 py-4 dark:border-white/10">
                        <Button type="button" variant="outline" onClick={() => setEditOpen(false)} className="h-11 rounded-2xl">Cancel</Button>
                        <Button type="button" onClick={() => void handleSaveLog()} disabled={saving} className="h-11 rounded-2xl bg-emerald-500 text-white hover:bg-emerald-400">{saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Save changes</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </ManagementWorkspaceShell>
    );
}

function renderRows({ loading, logs, openEditDialog }) {
    if (loading) return <TableRow className="border-slate-200/70 dark:border-white/10"><TableCell colSpan={9} className="py-16 text-center text-slate-400"><div className="flex items-center justify-center gap-2"><LoaderCircle className="h-4 w-4 animate-spin" />Loading attendance logs...</div></TableCell></TableRow>;
    if (logs.length === 0) return <TableRow className="border-slate-200/70 dark:border-white/10"><TableCell colSpan={9} className="py-16 text-center text-slate-400">No attendance logs found.</TableCell></TableRow>;
    return logs.map((log) => <TableRow key={log.id} className="border-slate-200/70 dark:border-white/10"><TableCell className="text-slate-950 dark:text-white"><div className="font-medium">{log.employee?.full_name}</div><div className="mt-1 text-xs text-slate-500">{log.employee?.employee_code}</div></TableCell><TableCell className="text-slate-700 dark:text-slate-300">{log.employee?.division ?? "-"}</TableCell><TableCell className="text-slate-700 dark:text-slate-300">{log.employee?.section ?? "-"}</TableCell><TableCell className="text-slate-700 dark:text-slate-300">{log.attendance_date}</TableCell><TableCell className="text-slate-700 dark:text-slate-300">{formatDateTime(log.clock_in_at, log.timezone)}</TableCell><TableCell className="text-slate-700 dark:text-slate-300">{formatDateTime(log.clock_out_at, log.timezone)}</TableCell><TableCell className="text-slate-700 dark:text-slate-300">{formatMinutes(log.worked_minutes)}</TableCell><TableCell className="text-slate-700 dark:text-slate-300"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${log.status === "active" ? "bg-amber-500/10 text-amber-700 dark:text-amber-200" : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-200"}`}>{log.status}</span></TableCell><TableCell className="text-right"><Button type="button" variant="outline" onClick={() => openEditDialog(log)} className="h-9 rounded-2xl border-slate-200/70 bg-white/80 px-3 text-slate-700 hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-white dark:hover:bg-white/10"><Pencil className="h-4 w-4" />Edit</Button></TableCell></TableRow>);
}

function updateFilters(setFilters, setMeta, changes) {
    setFilters((current) => ({ ...current, ...changes }));
    setMeta((current) => ({ ...current, current_page: 1 }));
}

function handlePage(event, meta, setMeta, nextPage) {
    event.preventDefault();
    if (nextPage < 1 || nextPage > meta.last_page) return;
    setMeta((current) => ({ ...current, current_page: nextPage }));
}

function Metric({ label, value }) {
    return <><p className="text-sm text-slate-400">{label}</p><p className="mt-3 text-3xl font-semibold text-foreground">{value}</p></>;
}

function Field({ label, children, error }) {
    return <label className="grid gap-2 text-sm text-slate-700 dark:text-slate-300"><span>{label}</span>{children}{error ? <span className="text-xs text-rose-500 dark:text-rose-300">{error}</span> : null}</label>;
}
