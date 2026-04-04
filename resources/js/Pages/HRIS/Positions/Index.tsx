// @ts-nocheck
import { Head, Link } from "@inertiajs/react";
import {
    BriefcaseBusiness,
    Edit3,
    LoaderCircle,
    RefreshCcw,
    Trash2,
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
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/Components/ui/select";
import { toast } from "@/lib/toast";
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
import {
    ALL_DEPARTMENTS_VALUE,
    ALL_SECTIONS_VALUE,
} from "@/Pages/HRIS/Employees/shared";
import { ManagementWorkspaceShell, SectionCard } from "@/Pages/HRIS/shared";
import { deletePosition, fetchPositions } from "@/services/positions";
import type { PaginationMeta } from "@/types/pagination";
import type { Position, PositionFilterValues } from "@/types/position";

const initialFilters: PositionFilterValues = {
    search: "",
    department_id: "",
    section_id: "",
};
const initialMeta: PaginationMeta = {
    current_page: 1,
    last_page: 1,
    per_page: 10,
    total: 0,
    from: null,
    to: null,
};

export default function PositionIndexPage() {
    const [positions, setPositions] = useState<Position[]>([]);
    const [filters, setFilters] = useState(initialFilters);
    const [meta, setMeta] = useState(initialMeta);
    const [departments, setDepartments] = useState([]);
    const [sections, setSections] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [deleting, setDeleting] = useState<Position | null>(null);
    const [deletingId, setDeletingId] = useState<number | null>(null);

    useEffect(() => {
        const timeout = window.setTimeout(() => {
            void loadPositions(meta.current_page);
        }, 250);

        return () => window.clearTimeout(timeout);
    }, [
        filters.search,
        filters.department_id,
        filters.section_id,
        meta.current_page,
    ]);

    const loadPositions = async (targetPage = 1) => {
        const params = { ...filters, page: targetPage, per_page: 10 };
        const cacheKey = buildListCacheKey("positions", params);
        const cached = getCachedList(cacheKey);

        if (cached) {
            setPositions(cached.data);
            setMeta(cached.meta);
            setDepartments(cached.options.departments);
            setSections(cached.options.sections);
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            setError("");

            const response = await fetchPositions(params);
            setPositions(response.data);
            setMeta(response.meta);
            setDepartments(response.options.departments);
            setSections(response.options.sections);
            setCachedList(cacheKey, response);
        } catch {
            setError("Unable to load positions right now.");
        } finally {
            setLoading(false);
        }
    };

    const paginationItems = useMemo(
        () => buildPagination(meta.current_page, meta.last_page),
        [meta.current_page, meta.last_page],
    );
    const employeeCount = useMemo(
        () =>
            positions.reduce(
                (count, position) => count + (position.employees_count ?? 0),
                0,
            ),
        [positions],
    );

    useDataMutationRefresh(["positions"], () => {
        void loadPositions(meta.current_page);
    });

    const confirmDelete = async () => {
        if (!deleting) {
            return;
        }

        try {
            setDeletingId(deleting.id);
            await toast.promise(deletePosition(deleting.id), {
                loading: {
                    title: "Deleting position",
                    description: "Removing the position master record.",
                },
                success: {
                    title: "Position deleted",
                    description: "The position master record was removed.",
                },
                error: {
                    title: "Delete failed",
                    description: "The position could not be removed.",
                },
            });
            invalidateListCache("positions");
            setDeleting(null);

            const nextPage =
                positions.length === 1 && meta.current_page > 1
                    ? meta.current_page - 1
                    : meta.current_page;
            if (nextPage !== meta.current_page) {
                setMeta((current) => ({ ...current, current_page: nextPage }));
                return;
            }

            await loadPositions(nextPage);
        } catch {
            setError("Unable to delete this position.");
        } finally {
            setDeletingId(null);
        }
    };

    return (
        <ManagementWorkspaceShell
            title="Positions"
            description="Manage position master data with department and section alignment, using the same workspace patterns as the other HRIS modules."
            eyebrow="Position management"
            breadcrumb={["HRIS", "Positions"]}
        >
            <Head title="Positions" />

            <section className="grid gap-4 xl:grid-cols-3">
                <SectionCard>
                    <p className="text-sm text-slate-400">
                        Positions in system
                    </p>
                    <p className="mt-3 text-3xl font-semibold text-foreground">
                        {meta.total}
                    </p>
                </SectionCard>
                <SectionCard>
                    <p className="text-sm text-slate-400">
                        Sections in current view
                    </p>
                    <p className="mt-3 text-3xl font-semibold text-foreground">
                        {
                            new Set(
                                positions.map(
                                    (position) =>
                                        position.section?.section_name,
                                ),
                            ).size
                        }
                    </p>
                </SectionCard>
                <SectionCard>
                    <div className="flex items-center justify-between gap-4">
                        <div>
                            <p className="text-sm text-slate-400">
                                Employees mapped
                            </p>
                            <p className="mt-3 text-3xl font-semibold text-foreground">
                                {employeeCount}
                            </p>
                        </div>
                        <div className="p-3 border rounded-2xl border-white/10 bg-white/5">
                            <BriefcaseBusiness className="w-5 h-5 text-violet-300" />
                        </div>
                    </div>
                </SectionCard>
            </section>

            <SectionCard className="p-0">
                <div className="p-5 border-b border-white/10">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                        <div>
                            <h2 className="text-xl font-semibold text-foreground">
                                Position directory
                            </h2>
                            <p className="mt-1 text-sm text-slate-400">
                                Search positions by code or name and filter them
                                by department and section.
                            </p>
                        </div>
                        <div className="flex gap-2">
                            <Link href="/hris/positions/create" prefetch>
                                <Button className="px-5 text-white h-11 rounded-2xl bg-emerald-500 hover:bg-emerald-400">
                                    Add position
                                </Button>
                            </Link>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => {
                                    invalidateListCache("positions");
                                    void loadPositions(meta.current_page);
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

                    <div className="mt-4 grid gap-3 xl:grid-cols-[1.2fr_0.8fr_0.8fr]">
                        <Input
                            value={filters.search}
                            onChange={(event) => {
                                setFilters((current) => ({
                                    ...current,
                                    search: event.target.value,
                                }));
                                setMeta((current) => ({
                                    ...current,
                                    current_page: 1,
                                }));
                            }}
                            placeholder="Search by position code or name"
                            className="text-foreground h-11 rounded-2xl border-white/10 bg-slate-950/50 placeholder:text-slate-500"
                        />
                        <Select
                            value={filters.department_id || undefined}
                            onValueChange={(value) => {
                                setFilters((current) => ({
                                    ...current,
                                    department_id:
                                        value === ALL_DEPARTMENTS_VALUE
                                            ? ""
                                            : value,
                                    section_id: "",
                                }));
                                setMeta((current) => ({
                                    ...current,
                                    current_page: 1,
                                }));
                            }}
                        >
                            <SelectTrigger>
                                <SelectValue placeholder="All departments" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value={ALL_DEPARTMENTS_VALUE}>
                                    All departments
                                </SelectItem>
                                {departments.map((department) => (
                                    <SelectItem
                                        key={department.id}
                                        value={String(department.id)}
                                    >
                                        {department.department_name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <Select
                            value={filters.section_id || undefined}
                            onValueChange={(value) => {
                                setFilters((current) => ({
                                    ...current,
                                    section_id:
                                        value === ALL_SECTIONS_VALUE
                                            ? ""
                                            : value,
                                }));
                                setMeta((current) => ({
                                    ...current,
                                    current_page: 1,
                                }));
                            }}
                        >
                            <SelectTrigger>
                                <SelectValue placeholder="All sections" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value={ALL_SECTIONS_VALUE}>
                                    All sections
                                </SelectItem>
                                {sections.map((section) => (
                                    <SelectItem
                                        key={section.id}
                                        value={String(section.id)}
                                    >
                                        {section.section_name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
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
                                    Position
                                </TableHead>
                                <TableHead className="px-4 py-2 font-medium text-slate-500">
                                    Code
                                </TableHead>
                                <TableHead className="px-4 py-2 font-medium text-slate-500">
                                    Department
                                </TableHead>
                                <TableHead className="px-4 py-2 font-medium text-slate-500">
                                    Section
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
                                        colSpan={6}
                                        className="px-4 py-16 text-center text-slate-400"
                                    >
                                        <div className="flex items-center justify-center gap-2">
                                            <LoaderCircle className="w-4 h-4 animate-spin" />
                                            Loading positions...
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ) : positions.length === 0 ? (
                                <TableRow className="border-slate-200/70 dark:border-white/10">
                                    <TableCell
                                        colSpan={6}
                                        className="px-4 py-16 text-center text-slate-400"
                                    >
                                        No positions found.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                positions.map((position) => (
                                    <TableRow
                                        key={position.id}
                                        className="border-slate-200/70 dark:border-white/10"
                                    >
                                        <TableCell className="px-4 py-4 text-slate-950 dark:text-white">
                                            <div className="font-medium">
                                                {position.position_name}
                                            </div>
                                        </TableCell>
                                        <TableCell className="px-4 py-4 text-slate-700 dark:text-slate-300">
                                            {position.position_code}
                                        </TableCell>
                                        <TableCell className="px-4 py-4 text-slate-700 dark:text-slate-300">
                                            {position.department
                                                ?.department_name ?? "—"}
                                        </TableCell>
                                        <TableCell className="px-4 py-4 text-slate-700 dark:text-slate-300">
                                            {position.section?.section_name ??
                                                "—"}
                                        </TableCell>
                                        <TableCell className="px-4 py-4 text-slate-700 dark:text-slate-300">
                                            {position.employees_count ?? 0}
                                        </TableCell>
                                        <TableCell className="px-4 py-4">
                                            <div className="flex justify-end gap-2">
                                                <Link
                                                    href={`/hris/positions/${position.id}/edit`}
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
                                                        setDeleting(position)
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
                        {meta.total} positions.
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
                title="Delete position?"
                description="This removes the position from the master list. Existing employee rows keep their stored position labels."
                confirmText="Confirm Delete"
                onConfirm={confirmDelete}
                loading={Boolean(deletingId)}
                tone="destructive"
            />
        </ManagementWorkspaceShell>
    );
}
