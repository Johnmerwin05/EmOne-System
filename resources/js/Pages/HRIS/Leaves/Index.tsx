// @ts-nocheck
import { Head, Link } from "@inertiajs/react";
import {
    Edit3,
    LoaderCircle,
    Plus,
    RefreshCcw,
    Tags,
    Trash2,
    TriangleAlert,
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";

import { Button } from "@/Components/ui/button";
import { ConfirmationDialog } from "@/Components/ui/confirmation-dialog";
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
import {
    Pagination,
    PaginationContent,
    PaginationEllipsis,
    PaginationItem,
    PaginationLink,
    PaginationNext,
    PaginationPrevious,
} from "@/Components/ui/pagination";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/Components/ui/table";
import { buildPagination } from "@/lib/pagination";
import {
    buildListCacheKey,
    getCachedList,
    invalidateListCache,
    setCachedList,
} from "@/lib/list-cache";
import { toast } from "@/lib/toast";
import {
    createLeaveType,
    deleteLeaveType,
    fetchLeaveTypes,
} from "@/services/leave-types";
import type {
    LeaveType,
    LeaveTypeFilterValues,
    LeaveTypeFormValues,
    LeaveTypeListParams,
    LeaveTypePayload,
} from "@/types/leave-type";
import type { PaginationMeta } from "@/types/pagination";
import { ManagementWorkspaceShell, SectionCard } from "@/Pages/HRIS/shared";

const initialFilters: LeaveTypeFilterValues = { search: "" };
const initialMeta: PaginationMeta = {
    current_page: 1,
    last_page: 1,
    per_page: 10,
    total: 0,
    from: null,
    to: null,
};
const emptyForm: LeaveTypeFormValues = {
    leave_type_code: "",
    leave_type_name: "",
    description: "",
    default_allocation: "",
    allocation_type: "monthly",
    accrual_rate: "",
    yearly_cap: "",
    accrual_start_policy: "immediate",
    reset_cycle: "none",
    carry_over_policy: "none",
};

export default function LeaveTypeIndex() {
    const [leaveTypes, setLeaveTypes] = useState<LeaveType[]>([]);
    const [filters, setFilters] =
        useState<LeaveTypeFilterValues>(initialFilters);
    const [meta, setMeta] = useState<PaginationMeta>(initialMeta);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [dialogOpen, setDialogOpen] = useState(false);
    const [deleting, setDeleting] = useState<LeaveType | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [deletingId, setDeletingId] = useState<number | null>(null);
    const [form, setForm] = useState<LeaveTypeFormValues>(emptyForm);
    const [formErrors, setFormErrors] = useState<Record<string, string[]>>({});

    useEffect(() => {
        const timeout = window.setTimeout(() => {
            void loadLeaveTypes(meta.current_page);
        }, 250);

        return () => window.clearTimeout(timeout);
    }, [filters.search, meta.current_page]);

    const loadLeaveTypes = async (targetPage = 1) => {
        const params: LeaveTypeListParams = {
            ...filters,
            page: targetPage,
            per_page: 10,
        };
        const cacheKey = buildListCacheKey("leave-types", params);
        const cached = getCachedList(cacheKey);

        if (cached) {
            setLeaveTypes(cached.data);
            setMeta(cached.meta);
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            setError("");
            const response = await fetchLeaveTypes(params);
            setLeaveTypes(response.data);
            setMeta(response.meta);
            setCachedList(cacheKey, response);
        } catch {
            setError("Unable to load leave types right now.");
        } finally {
            setLoading(false);
        }
    };

    const openCreateDialog = () => {
        setForm(emptyForm);
        setFormErrors({});
        setDialogOpen(true);
    };

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setSubmitting(true);
        setFormErrors({});

        const payload: LeaveTypePayload = {
            leave_type_code: form.leave_type_code,
            leave_type_name: form.leave_type_name,
            description: form.description.trim() || null,
            default_allocation:
                form.default_allocation === ""
                    ? null
                    : Number(form.default_allocation),
            allocation_type: form.allocation_type,
            accrual_rate:
                form.accrual_rate === "" ? null : Number(form.accrual_rate),
            yearly_cap: form.yearly_cap === "" ? null : Number(form.yearly_cap),
            accrual_start_policy: form.accrual_start_policy,
            reset_cycle: form.reset_cycle,
            carry_over_policy: form.carry_over_policy,
        };

        try {
            await toast.promise(createLeaveType(payload), {
                loading: {
                    title: "Creating leave type",
                    description: "Adding a new leave type.",
                },
                success: {
                    title: "Leave type created",
                    description: "The leave type was created successfully.",
                },
                error: {
                    title: "Save failed",
                    description: "The leave type could not be created.",
                },
            });
            invalidateListCache("leave-types");

            setDialogOpen(false);
            setForm(emptyForm);
            await loadLeaveTypes(1);
        } catch (submitError: any) {
            if (submitError?.response?.status === 422) {
                setFormErrors(submitError.response.data.errors || {});
            } else {
                setError("Unable to save the leave type right now.");
            }
        } finally {
            setSubmitting(false);
        }
    };

    const confirmDelete = async () => {
        if (!deleting) return;

        try {
            setDeletingId(deleting.id);
            await toast.promise(deleteLeaveType(deleting.id), {
                loading: {
                    title: "Deleting leave type",
                    description: "Removing the leave type.",
                },
                success: {
                    title: "Leave type deleted",
                    description: "The leave type was removed successfully.",
                },
                error: {
                    title: "Delete failed",
                    description: "The leave type could not be removed.",
                },
            });
            invalidateListCache("leave-types");
            setDeleting(null);
            await loadLeaveTypes(meta.current_page);
        } catch {
            setError("Unable to delete this leave type.");
        } finally {
            setDeletingId(null);
        }
    };

    const summary = useMemo(
        () => ({
            allocated: leaveTypes.filter(
                (item) => item.default_allocation !== null,
            ).length,
        }),
        [leaveTypes],
    );

    return (
        <ManagementWorkspaceShell
            title="Leave Types"
            description="Manage leave type definitions and the policy rules used to compute balances across the application."
            eyebrow="Leave type management"
            breadcrumb={["HRIS", "Leave Types"]}
        >
            <Head title="Leave Types" />

            <section className="grid gap-4 xl:grid-cols-3">
                <SectionCard>
                    <div className="flex items-center justify-between gap-4">
                        <div>
                            <p className="text-sm text-slate-400">
                                Leave types in view
                            </p>
                            <p className="mt-3 text-3xl font-semibold text-foreground">
                                {meta.total}
                            </p>
                        </div>
                        <div className="p-3 border rounded-2xl border-white/10 bg-white/5">
                            <Tags className="w-5 h-5 text-emerald-300" />
                        </div>
                    </div>
                </SectionCard>
                <SectionCard>
                    <p className="text-sm text-slate-400">
                        With default allocation
                    </p>
                    <p className="mt-3 text-3xl font-semibold text-foreground">
                        {summary.allocated}
                    </p>
                </SectionCard>
                <SectionCard>
                    <p className="text-sm text-slate-400">Policy engine</p>
                    <p className="mt-3 text-3xl font-semibold text-foreground">
                        Dynamic
                    </p>
                </SectionCard>
            </section>

            <SectionCard className="p-0">
                <div className="p-5 border-b border-white/10">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                        <div>
                            <h2 className="text-xl font-semibold text-foreground">
                                Leave type directory
                            </h2>
                            <p className="mt-1 text-sm text-slate-400">
                                Create leave types here and open the dedicated
                                edit page for full policy updates.
                            </p>
                        </div>
                        <div className="flex gap-2">
                            <Button
                                onClick={openCreateDialog}
                                className="px-5 text-white h-11 rounded-2xl bg-emerald-500 hover:bg-emerald-400"
                            >
                                <Plus className="w-4 h-4" />
                                Add leave type
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => {
                                    invalidateListCache("leave-types");
                                    void loadLeaveTypes(meta.current_page);
                                }}
                                className="h-11 rounded-2xl border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 hover:text-white"
                            >
                                <RefreshCcw
                                    className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
                                />
                                Refresh
                            </Button>
                        </div>
                    </div>
                    <div className="mt-5">
                        <Input
                            value={filters.search}
                            onChange={(event) => {
                                setFilters({ search: event.target.value });
                                setMeta((current) => ({
                                    ...current,
                                    current_page: 1,
                                }));
                            }}
                            placeholder="Search by code, name, or description"
                            className="text-foreground h-11 rounded-2xl border-white/10 bg-slate-950/50 placeholder:text-slate-500"
                        />
                    </div>
                </div>

                {error ? (
                    <div className="px-5 pt-5">
                        <div className="px-4 py-3 text-sm border rounded-2xl border-rose-400/20 bg-rose-400/10 text-rose-200">
                            {error}
                        </div>
                    </div>
                ) : null}

                <div className="px-5 pb-2">
                    <Table className="text-left border-separate border-spacing-y-3">
                        <TableHeader>
                            <TableRow className="border-transparent text-xs uppercase tracking-[0.24em] text-slate-500">
                                <TableHead className="px-4 py-2 font-medium text-slate-500">
                                    Code
                                </TableHead>
                                <TableHead className="px-4 py-2 font-medium text-slate-500">
                                    Name
                                </TableHead>
                                <TableHead className="px-4 py-2 font-medium text-slate-500">
                                    Description
                                </TableHead>
                                <TableHead className="px-4 py-2 font-medium text-slate-500">
                                    Policy
                                </TableHead>
                                <TableHead className="px-4 py-2 font-medium text-right text-slate-500">
                                    Actions
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {loading ? (
                                <TableRow className="border-transparent">
                                    <TableCell
                                        colSpan={5}
                                        className="px-4 py-12 text-sm text-center text-slate-400"
                                    >
                                        <span className="inline-flex items-center gap-2">
                                            <LoaderCircle className="w-4 h-4 animate-spin" />
                                            Loading leave types...
                                        </span>
                                    </TableCell>
                                </TableRow>
                            ) : leaveTypes.length === 0 ? (
                                <TableRow className="border-transparent">
                                    <TableCell
                                        colSpan={5}
                                        className="px-4 py-12 text-sm text-center text-slate-400"
                                    >
                                        No leave types matched your search.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                leaveTypes.map((leaveType) => (
                                    <TableRow
                                        key={leaveType.id}
                                        className="border-transparent bg-slate-950/40 shadow-[0_10px_30px_rgba(0,0,0,0.18)]"
                                    >
                                        <TableCell className="px-4 py-4 font-medium text-white align-top border border-r-0 rounded-l-3xl border-white/10">
                                            {leaveType.leave_type_code}
                                        </TableCell>
                                        <TableCell className="px-4 py-4 text-white align-top border border-x-0 border-white/10">
                                            {leaveType.leave_type_name}
                                        </TableCell>
                                        <TableCell className="px-4 py-4 text-sm align-top border border-x-0 border-white/10 text-slate-300">
                                            {leaveType.description ||
                                                "No description provided."}
                                        </TableCell>
                                        <TableCell className="px-4 py-4 text-sm align-top border border-x-0 border-white/10 text-slate-300">
                                            <div className="text-white capitalize">
                                                {leaveType.allocation_type}
                                            </div>
                                            <div className="mt-1 text-slate-400">
                                                {leaveType.accrual_rate !== null
                                                    ? `${leaveType.accrual_rate} per cycle`
                                                    : leaveType.default_allocation !==
                                                        null
                                                      ? `${leaveType.default_allocation} default`
                                                      : "No default"}
                                            </div>
                                            <div className="mt-1 text-slate-500">
                                                {leaveType.reset_cycle ===
                                                "yearly"
                                                    ? "Yearly reset"
                                                    : "No reset"}{" "}
                                                /{" "}
                                                {leaveType.accrual_start_policy ===
                                                "after_1_year"
                                                    ? "After 1 year"
                                                    : "Immediate"}
                                            </div>
                                        </TableCell>
                                        <TableCell className="px-4 py-4 align-top border border-l-0 rounded-r-3xl border-white/10">
                                            <div className="flex justify-end gap-2">
                                                <Button
                                                    asChild
                                                    variant="outline"
                                                    className="rounded-xl border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 hover:text-white"
                                                >
                                                    <Link
                                                        href={`/hris/leaves/${leaveType.id}/edit`}
                                                    >
                                                        <Edit3 className="w-4 h-4" />
                                                        Edit
                                                    </Link>
                                                </Button>
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    onClick={() =>
                                                        setDeleting(leaveType)
                                                    }
                                                    disabled={
                                                        deletingId ===
                                                        leaveType.id
                                                    }
                                                    className="rounded-xl border-rose-400/20 bg-rose-400/10 text-rose-200 hover:bg-rose-400/20 hover:text-rose-100"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                    Delete
                                                </Button>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </div>

                <div className="flex flex-col gap-4 p-5 text-sm border-t border-white/10 text-slate-400">
                    <p>
                        {meta.total > 0
                            ? `Showing ${meta.from} to ${meta.to} of ${meta.total} leave types`
                            : "No leave types available"}
                    </p>
                    <Pagination>
                        <PaginationContent>
                            <PaginationItem>
                                <PaginationPrevious
                                    disabled={meta.current_page <= 1 || loading}
                                    onClick={() =>
                                        setMeta((current) => ({
                                            ...current,
                                            current_page: Math.max(
                                                1,
                                                current.current_page - 1,
                                            ),
                                        }))
                                    }
                                />
                            </PaginationItem>
                            {buildPagination(
                                meta.current_page,
                                meta.last_page,
                            ).map((item, index) => (
                                <PaginationItem key={`${item}-${index}`}>
                                    {item === "ellipsis" ? (
                                        <PaginationEllipsis />
                                    ) : (
                                        <PaginationLink
                                            isActive={
                                                item === meta.current_page
                                            }
                                            onClick={() =>
                                                setMeta((current) => ({
                                                    ...current,
                                                    current_page: item,
                                                }))
                                            }
                                        >
                                            {item}
                                        </PaginationLink>
                                    )}
                                </PaginationItem>
                            ))}
                            <PaginationItem>
                                <PaginationNext
                                    disabled={
                                        meta.current_page >= meta.last_page ||
                                        loading
                                    }
                                    onClick={() =>
                                        setMeta((current) => ({
                                            ...current,
                                            current_page: Math.min(
                                                current.last_page,
                                                current.current_page + 1,
                                            ),
                                        }))
                                    }
                                />
                            </PaginationItem>
                        </PaginationContent>
                    </Pagination>
                </div>
            </SectionCard>

            <Dialog
                open={dialogOpen}
                onOpenChange={(open) => !submitting && setDialogOpen(open)}
            >
                <DialogContent
                    showCloseButton={!submitting}
                    overlayClassName="bg-slate-950/55 backdrop-blur-md"
                    className="max-w-[calc(100%-1.5rem)] rounded-[28px] border border-white/10 bg-slate-950/95 p-0 text-white shadow-2xl shadow-black/40 sm:max-w-2xl"
                >
                    <DialogHeader className="px-6 pt-6 pb-5 text-left border-b border-white/10 sm:px-7">
                        <DialogTitle className="text-xl font-semibold text-white">
                            Create Leave Type
                        </DialogTitle>
                        <DialogDescription className="text-sm leading-6 text-slate-300">
                            Add a new leave type and set its baseline policy
                            configuration.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submit}>
                        <div className="grid gap-4 px-6 py-5 sm:px-7">
                            <Field
                                label="Leave Type Code"
                                required
                                error={formErrors.leave_type_code?.[0]}
                            >
                                <Input
                                    value={form.leave_type_code}
                                    onChange={(event) =>
                                        setForm((current) => ({
                                            ...current,
                                            leave_type_code: event.target.value,
                                        }))
                                    }
                                    className="text-white h-11 rounded-2xl border-white/10 bg-white/5"
                                />
                            </Field>
                            <Field
                                label="Leave Type Name"
                                required
                                error={formErrors.leave_type_name?.[0]}
                            >
                                <Input
                                    value={form.leave_type_name}
                                    onChange={(event) =>
                                        setForm((current) => ({
                                            ...current,
                                            leave_type_name: event.target.value,
                                        }))
                                    }
                                    className="text-white h-11 rounded-2xl border-white/10 bg-white/5"
                                />
                            </Field>
                            <div className="grid gap-4 md:grid-cols-2">
                                <Field
                                    label="Allocation Type"
                                    required
                                    error={formErrors.allocation_type?.[0]}
                                >
                                    <Select
                                        value={form.allocation_type}
                                        onValueChange={(value) =>
                                            setForm((current) => ({
                                                ...current,
                                                allocation_type: value,
                                            }))
                                        }
                                    >
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select allocation type" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="monthly">
                                                Monthly
                                            </SelectItem>
                                            <SelectItem value="yearly">
                                                Yearly
                                            </SelectItem>
                                            <SelectItem value="custom">
                                                Custom
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                </Field>
                                <Field
                                    label="Default Allocation"
                                    error={formErrors.default_allocation?.[0]}
                                >
                                    <Input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={form.default_allocation}
                                        onChange={(event) =>
                                            setForm((current) => ({
                                                ...current,
                                                default_allocation:
                                                    event.target.value,
                                            }))
                                        }
                                        className="text-white h-11 rounded-2xl border-white/10 bg-white/5"
                                    />
                                </Field>
                            </div>
                            <div className="grid gap-4 md:grid-cols-2">
                                <Field
                                    label="Accrual Rate"
                                    error={formErrors.accrual_rate?.[0]}
                                >
                                    <Input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={form.accrual_rate}
                                        onChange={(event) =>
                                            setForm((current) => ({
                                                ...current,
                                                accrual_rate:
                                                    event.target.value,
                                            }))
                                        }
                                        className="text-white h-11 rounded-2xl border-white/10 bg-white/5"
                                    />
                                </Field>
                                <Field
                                    label="Yearly Cap"
                                    error={formErrors.yearly_cap?.[0]}
                                >
                                    <Input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={form.yearly_cap}
                                        onChange={(event) =>
                                            setForm((current) => ({
                                                ...current,
                                                yearly_cap: event.target.value,
                                            }))
                                        }
                                        className="text-white h-11 rounded-2xl border-white/10 bg-white/5"
                                    />
                                </Field>
                            </div>
                            <div className="grid gap-4 md:grid-cols-3">
                                <Field
                                    label="Accrual Start Policy"
                                    required
                                    error={formErrors.accrual_start_policy?.[0]}
                                >
                                    <Select
                                        value={form.accrual_start_policy}
                                        onValueChange={(value) =>
                                            setForm((current) => ({
                                                ...current,
                                                accrual_start_policy: value,
                                            }))
                                        }
                                    >
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select policy" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="immediate">
                                                Immediate
                                            </SelectItem>
                                            <SelectItem value="after_1_year">
                                                After 1 Year
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                </Field>
                                <Field
                                    label="Reset Cycle"
                                    required
                                    error={formErrors.reset_cycle?.[0]}
                                >
                                    <Select
                                        value={form.reset_cycle}
                                        onValueChange={(value) =>
                                            setForm((current) => ({
                                                ...current,
                                                reset_cycle: value,
                                            }))
                                        }
                                    >
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select reset cycle" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="yearly">
                                                Yearly
                                            </SelectItem>
                                            <SelectItem value="none">
                                                None
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                </Field>
                                <Field
                                    label="Carry Over"
                                    required
                                    error={formErrors.carry_over_policy?.[0]}
                                >
                                    <Select
                                        value={form.carry_over_policy}
                                        onValueChange={(value) =>
                                            setForm((current) => ({
                                                ...current,
                                                carry_over_policy: value,
                                            }))
                                        }
                                    >
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select carry over" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="none">
                                                None
                                            </SelectItem>
                                            <SelectItem value="full">
                                                Full
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                </Field>
                            </div>
                            <Field
                                label="Description"
                                error={formErrors.description?.[0]}
                            >
                                <textarea
                                    value={form.description}
                                    onChange={(event) =>
                                        setForm((current) => ({
                                            ...current,
                                            description: event.target.value,
                                        }))
                                    }
                                    rows={6}
                                    className="w-full px-3 py-3 text-sm text-white transition border outline-none app-scrollbar min-h-32 rounded-2xl border-white/10 bg-white/5 focus:border-emerald-400/40 focus:ring-1 focus:ring-emerald-400/40"
                                />
                            </Field>
                        </div>
                        <DialogFooter className="px-6 py-4 border-t border-white/10 bg-slate-950/80 sm:px-7">
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={() => setDialogOpen(false)}
                                disabled={submitting}
                                className="px-5 border h-11 rounded-2xl border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 hover:text-white"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                disabled={submitting}
                                className="px-5 h-11 rounded-2xl bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                            >
                                {submitting ? (
                                    <LoaderCircle className="w-4 h-4 animate-spin" />
                                ) : null}
                                Create Leave Type
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <ConfirmationDialog
                open={!!deleting}
                onOpenChange={(open) => !open && setDeleting(null)}
                title="Delete leave type?"
                description={`Are you sure you want to delete this leave type${deleting ? `, ${deleting.leave_type_name}` : ""}? This action cannot be undone.`}
                confirmText="Confirm Delete"
                onConfirm={confirmDelete}
                loading={deletingId === deleting?.id}
                icon={TriangleAlert}
                tone="destructive"
            />
        </ManagementWorkspaceShell>
    );
}

function Field({
    label,
    required,
    error,
    children,
}: {
    label: string;
    required?: boolean;
    error?: string;
    children: React.ReactNode;
}) {
    return (
        <label className="grid gap-2 text-sm text-slate-300">
            <span className="font-medium text-slate-200">
                {label}
                {required ? (
                    <span className="ml-1 text-rose-300">*</span>
                ) : null}
            </span>
            {children}
            {error ? (
                <span className="text-xs text-rose-300">{error}</span>
            ) : null}
        </label>
    );
}
