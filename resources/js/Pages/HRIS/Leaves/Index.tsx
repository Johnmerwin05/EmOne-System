// @ts-nocheck
import { Head, Link } from "@inertiajs/react";
import {
    Edit3,
    LoaderCircle,
    RefreshCcw,
    Tags,
    Trash2,
    TriangleAlert,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Button } from "@/Components/ui/button";
import { ConfirmationDialog } from "@/Components/ui/confirmation-dialog";
import { useDataMutationRefresh } from "@/lib/data-sync";
import { Input } from "@/Components/ui/input";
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
import { deleteLeaveType, fetchLeaveTypes } from "@/services/leave-types";
import type {
    LeaveType,
    LeaveTypeFilterValues,
    LeaveTypeListParams,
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
export default function LeaveTypeIndex() {
    const [leaveTypes, setLeaveTypes] = useState<LeaveType[]>([]);
    const [filters, setFilters] =
        useState<LeaveTypeFilterValues>(initialFilters);
    const [meta, setMeta] = useState<PaginationMeta>(initialMeta);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [deleting, setDeleting] = useState<LeaveType | null>(null);
    const [deletingId, setDeletingId] = useState<number | null>(null);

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

    useDataMutationRefresh(["leave-types"], () => {
        void loadLeaveTypes(meta.current_page);
    });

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
                                Open dedicated create and edit pages to manage
                                leave type policy configuration.
                            </p>
                        </div>
                        <div className="flex gap-2">
                            <Button asChild className="px-5 text-white h-11 rounded-2xl bg-emerald-500 hover:bg-emerald-400">
                                <Link href="/hris/leaves/create">
                                    Add leave type
                                </Link>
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
                    <Table className="text-left">
                        <TableHeader>
                            <TableRow className="border-slate-200/70 text-xs uppercase tracking-[0.24em] text-slate-500 hover:bg-transparent dark:border-white/10">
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
                                <TableRow className="border-slate-200/70 dark:border-white/10">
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
                                <TableRow className="border-slate-200/70 dark:border-white/10">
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
                                        className="border-slate-200/70 dark:border-white/10"
                                    >
                                        <TableCell className="px-4 py-4 align-top font-medium text-slate-950 dark:text-white">
                                            {leaveType.leave_type_code}
                                        </TableCell>
                                        <TableCell className="px-4 py-4 align-top text-slate-950 dark:text-white">
                                            {leaveType.leave_type_name}
                                        </TableCell>
                                        <TableCell className="px-4 py-4 align-top text-sm text-slate-700 dark:text-slate-300">
                                            {leaveType.description ||
                                                "No description provided."}
                                        </TableCell>
                                        <TableCell className="px-4 py-4 align-top text-sm text-slate-700 dark:text-slate-300">
                                            <div className="capitalize text-slate-950 dark:text-white">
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
                                        <TableCell className="px-4 py-4 align-top">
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
