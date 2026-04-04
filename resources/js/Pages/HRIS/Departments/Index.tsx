// @ts-nocheck
import { Head, Link } from "@inertiajs/react";
import {
    Building2,
    Edit3,
    LoaderCircle,
    RefreshCcw,
    Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Button } from "@/Components/ui/button";
import { ConfirmationDialog } from "@/Components/ui/confirmation-dialog";
import { useDataMutationRefresh } from "@/lib/data-sync";
import { toast } from "@/lib/toast";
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
import {
    buildListCacheKey,
    getCachedList,
    invalidateListCache,
    setCachedList,
} from "@/lib/list-cache";
import { buildPagination } from "@/lib/pagination";
import { deleteDepartment, fetchDepartments } from "@/services/departments";
import type { Department, DepartmentFilterValues } from "@/types/department";
import type { PaginationMeta } from "@/types/pagination";
import { ManagementWorkspaceShell, SectionCard } from "@/Pages/HRIS/shared";

const initialFilters: DepartmentFilterValues = { search: "" };
const initialMeta: PaginationMeta = {
    current_page: 1,
    last_page: 1,
    per_page: 10,
    total: 0,
    from: null,
    to: null,
};

export default function DepartmentIndexPage() {
    const [departments, setDepartments] = useState<Department[]>([]);
    const [filters, setFilters] = useState(initialFilters);
    const [meta, setMeta] = useState(initialMeta);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [deleting, setDeleting] = useState<Department | null>(null);
    const [deletingId, setDeletingId] = useState<number | null>(null);

    useEffect(() => {
        const timeout = window.setTimeout(() => {
            void loadDepartments(meta.current_page);
        }, 250);

        return () => window.clearTimeout(timeout);
    }, [filters.search, meta.current_page]);

    const loadDepartments = async (targetPage = 1) => {
        const params = {
            ...filters,
            page: targetPage,
            per_page: 10,
        };
        const cacheKey = buildListCacheKey("departments", params);
        const cached = getCachedList(cacheKey);

        if (cached) {
            setDepartments(cached.data);
            setMeta(cached.meta);
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            setError("");

            const response = await fetchDepartments(params);

            setDepartments(response.data);
            setMeta(response.meta);
            setCachedList(cacheKey, response);
        } catch {
            setError("Unable to load departments right now.");
        } finally {
            setLoading(false);
        }
    };

    const summary = useMemo(() => {
        const employeeCount = departments.reduce(
            (count, department) => count + (department.employees_count ?? 0),
            0,
        );
        const sectionCount = departments.reduce(
            (count, department) => count + (department.sections_count ?? 0),
            0,
        );

        return { employeeCount, sectionCount };
    }, [departments]);

    const paginationItems = useMemo(
        () => buildPagination(meta.current_page, meta.last_page),
        [meta.current_page, meta.last_page],
    );

    useDataMutationRefresh(["departments"], () => {
        void loadDepartments(meta.current_page);
    });

    const confirmDelete = async () => {
        if (!deleting) {
            return;
        }

        try {
            setDeletingId(deleting.id);
            await toast.promise(deleteDepartment(deleting.id), {
                loading: {
                    title: "Deleting department",
                    description: "Removing the department master record.",
                },
                success: {
                    title: "Department deleted",
                    description: "The department master record was removed.",
                },
                error: {
                    title: "Delete failed",
                    description: "The department could not be removed.",
                },
            });
            invalidateListCache("departments");
            setDeleting(null);

            const nextPage =
                departments.length === 1 && meta.current_page > 1
                    ? meta.current_page - 1
                    : meta.current_page;

            if (nextPage !== meta.current_page) {
                setMeta((current) => ({ ...current, current_page: nextPage }));
                return;
            }

            await loadDepartments(nextPage);
        } catch {
            setError("Unable to delete this department.");
        } finally {
            setDeletingId(null);
        }
    };

    return (
        <ManagementWorkspaceShell
            title="Departments"
            description="Manage department master data with the same workspace layout, sticky actions, and table patterns used in the employee module."
            eyebrow="Department management"
            breadcrumb={["HRIS", "Departments"]}
        >
            <Head title="Departments" />

            <section className="grid gap-4 xl:grid-cols-3">
                <SectionCard>
                    <p className="text-sm text-slate-400">
                        Departments in system
                    </p>
                    <p className="mt-3 text-3xl font-semibold text-foreground">
                        {meta.total}
                    </p>
                </SectionCard>
                <SectionCard>
                    <p className="text-sm text-slate-400">
                        Sections across current page
                    </p>
                    <p className="mt-3 text-3xl font-semibold text-foreground">
                        {summary.sectionCount}
                    </p>
                </SectionCard>
                <SectionCard>
                    <div className="flex items-center justify-between gap-4">
                        <div>
                            <p className="text-sm text-slate-400">
                                Employees mapped
                            </p>
                            <p className="mt-3 text-3xl font-semibold text-foreground">
                                {summary.employeeCount}
                            </p>
                        </div>
                        <div className="p-3 border rounded-2xl border-white/10 bg-white/5">
                            <Building2 className="w-5 h-5 text-emerald-300" />
                        </div>
                    </div>
                </SectionCard>
            </section>

            <SectionCard className="p-0">
                <div className="p-5 border-b border-white/10">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                        <div>
                            <h2 className="text-xl font-semibold text-foreground">
                                Department directory
                            </h2>
                            <p className="mt-1 text-sm text-slate-400">
                                Search departments by code or name, then create
                                or update records on dedicated pages.
                            </p>
                        </div>
                        <div className="flex gap-2">
                            <Link href="/hris/departments/create" prefetch>
                                <Button className="px-5 text-white h-11 rounded-2xl bg-emerald-500 hover:bg-emerald-400">
                                    Add department
                                </Button>
                            </Link>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => {
                                    invalidateListCache("departments");
                                    void loadDepartments(meta.current_page);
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

                    <div className="max-w-xl mt-4">
                        <Input
                            value={filters.search}
                            onChange={(event) => {
                                setFilters({ search: event.target.value });
                                setMeta((current) => ({
                                    ...current,
                                    current_page: 1,
                                }));
                            }}
                            placeholder="Search by department code or name"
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
                                    Department
                                </TableHead>
                                <TableHead className="px-4 py-2 font-medium text-slate-500">
                                    Code
                                </TableHead>
                                <TableHead className="px-4 py-2 font-medium text-slate-500">
                                    Sections
                                </TableHead>
                                <TableHead className="px-4 py-2 font-medium text-slate-500">
                                    Employees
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
                                        className="px-4 py-16 text-center text-slate-400"
                                    >
                                        <div className="flex items-center justify-center gap-2">
                                            <LoaderCircle className="w-4 h-4 animate-spin" />
                                            Loading departments...
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ) : departments.length === 0 ? (
                                <TableRow className="border-slate-200/70 dark:border-white/10">
                                    <TableCell
                                        colSpan={5}
                                        className="px-4 py-16 text-center text-slate-400"
                                    >
                                        No departments found.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                departments.map((department) => (
                                    <TableRow
                                        key={department.id}
                                        className="border-slate-200/70 dark:border-white/10"
                                    >
                                        <TableCell className="px-4 py-4 text-slate-950 dark:text-white">
                                            <div className="font-medium">
                                                {department.department_name}
                                            </div>
                                        </TableCell>
                                        <TableCell className="px-4 py-4 text-slate-700 dark:text-slate-300">
                                            {department.department_code}
                                        </TableCell>
                                        <TableCell className="px-4 py-4 text-slate-700 dark:text-slate-300">
                                            {department.sections_count ?? 0}
                                        </TableCell>
                                        <TableCell className="px-4 py-4 text-slate-700 dark:text-slate-300">
                                            {department.employees_count ?? 0}
                                        </TableCell>
                                        <TableCell className="px-4 py-4">
                                            <div className="flex justify-end gap-2">
                                                <Link
                                                    href={`/hris/departments/${department.id}/edit`}
                                                >
                                                    <Button
                                                        variant="outline"
                                                        className="h-10 rounded-2xl border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 hover:text-white"
                                                    >
                                                        <Edit3 className="w-4 h-4" />
                                                        Edit
                                                    </Button>
                                                </Link>
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    onClick={() =>
                                                        setDeleting(department)
                                                    }
                                                    className="h-10 rounded-2xl border-rose-400/30 bg-rose-400/10 text-rose-200 hover:bg-rose-400/20 hover:text-rose-100"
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

                <div className="flex items-center justify-between gap-4 px-5 py-4 border-t border-white/10">
                    <p className="text-sm text-slate-400">
                        Showing {meta.from ?? 0} to {meta.to ?? 0} of{" "}
                        {meta.total} departments.
                    </p>
                    <Pagination>
                        <PaginationContent>
                            <PaginationItem>
                                <PaginationPrevious
                                    href="#"
                                    onClick={(event) => {
                                        event.preventDefault();
                                        if (meta.current_page > 1) {
                                            setMeta((current) => ({
                                                ...current,
                                                current_page:
                                                    current.current_page - 1,
                                            }));
                                        }
                                    }}
                                    className={
                                        meta.current_page === 1
                                            ? "pointer-events-none opacity-50"
                                            : ""
                                    }
                                />
                            </PaginationItem>
                            {paginationItems.map((item, index) => (
                                <PaginationItem key={`${item}-${index}`}>
                                    {item === "ellipsis" ? (
                                        <PaginationEllipsis />
                                    ) : (
                                        <PaginationLink
                                            href="#"
                                            isActive={
                                                item === meta.current_page
                                            }
                                            onClick={(event) => {
                                                event.preventDefault();
                                                setMeta((current) => ({
                                                    ...current,
                                                    current_page: item,
                                                }));
                                            }}
                                        >
                                            {item}
                                        </PaginationLink>
                                    )}
                                </PaginationItem>
                            ))}
                            <PaginationItem>
                                <PaginationNext
                                    href="#"
                                    onClick={(event) => {
                                        event.preventDefault();
                                        if (
                                            meta.current_page < meta.last_page
                                        ) {
                                            setMeta((current) => ({
                                                ...current,
                                                current_page:
                                                    current.current_page + 1,
                                            }));
                                        }
                                    }}
                                    className={
                                        meta.current_page === meta.last_page
                                            ? "pointer-events-none opacity-50"
                                            : ""
                                    }
                                />
                            </PaginationItem>
                        </PaginationContent>
                    </Pagination>
                </div>
            </SectionCard>

            <ConfirmationDialog
                open={Boolean(deleting)}
                onOpenChange={(open) => !open && setDeleting(null)}
                title="Delete department?"
                description="This removes the department and its section master records. Existing employee rows keep their stored department labels."
                confirmText="Confirm Delete"
                onConfirm={confirmDelete}
                loading={Boolean(deletingId)}
                tone="destructive"
            />
        </ManagementWorkspaceShell>
    );
}
