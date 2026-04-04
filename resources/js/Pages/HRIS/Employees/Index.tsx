// @ts-nocheck
import { Head, Link } from "@inertiajs/react";
import {
    Edit3,
    LoaderCircle,
    Mail,
    Phone,
    Plus,
    RefreshCcw,
    Trash2,
    TriangleAlert,
    Users2,
} from "lucide-react";
import {
    startTransition,
    useDeferredValue,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";

import { Button } from "@/Components/ui/button";
import { ConfirmationDialog } from "@/Components/ui/confirmation-dialog";
import { useDataMutationRefresh } from "@/lib/data-sync";
import { toast } from "@/lib/toast";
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
    deleteEmployee,
    fetchEmployees as fetchEmployeesRequest,
} from "@/services/employees";
import type {
    Employee,
    EmployeeFilterValues,
    EmployeeListParams,
} from "@/types/employee";
import type { PaginationMeta } from "@/types/pagination";

import {
    EmployeeFilters,
    EmployeeWorkspaceShell,
    PrimaryCreateButton,
    SectionCard,
    employmentStatusTone,
} from "./shared";
import { formatCurrency } from "@/lib/utils";
import {
    buildEmployeeListCacheKey,
    getCachedEmployeeList,
    invalidateEmployeeListCache,
    setCachedEmployeeList,
} from "./cache";

const initialFilters: EmployeeFilterValues = {
    search: "",
    department: "",
    section: "",
};

const initialMeta: PaginationMeta = {
    current_page: 1,
    last_page: 1,
    per_page: 10,
    total: 0,
    from: null,
    to: null,
};

export default function EmployeeIndex({ initialData = null }) {
    const [employees, setEmployees] = useState<Employee[]>(
        initialData?.data ?? [],
    );
    const [filters, setFilters] =
        useState<EmployeeFilterValues>(initialData?.filters ?? initialFilters);
    const [meta, setMeta] = useState<PaginationMeta>(initialData?.meta ?? initialMeta);
    const [options, setOptions] = useState(initialData?.options ?? { departments: [], sections: [] });
    const [loading, setLoading] = useState(!initialData);
    const [deletingId, setDeletingId] = useState<number | null>(null);
    const [employeeToDelete, setEmployeeToDelete] = useState<Employee | null>(
        null,
    );
    const [error, setError] = useState("");
    const [hasHydratedInitialData, setHasHydratedInitialData] = useState(Boolean(initialData));
    const deferredFilters = useDeferredValue(filters);
    const requestSequenceRef = useRef(0);

    useEffect(() => {
        if (!initialData) {
            return;
        }

        const cacheKey = buildEmployeeListCacheKey({
            ...initialData.filters,
            page: initialData.meta.current_page,
            per_page: initialData.meta.per_page,
        });

        setCachedEmployeeList(cacheKey, initialData);
    }, [initialData]);

    useEffect(() => {
        if (hasHydratedInitialData) {
            setHasHydratedInitialData(false);
            return;
        }

        const timeout = window.setTimeout(() => {
            void loadEmployees(meta.current_page);
        }, 250);

        return () => window.clearTimeout(timeout);
    }, [
        deferredFilters.search,
        deferredFilters.department,
        deferredFilters.section,
        meta.current_page,
        hasHydratedInitialData,
    ]);

    const loadEmployees = async (
        targetPage = 1,
        requestOptions?: { force?: boolean },
    ) => {
        const params: EmployeeListParams = {
            ...deferredFilters,
            page: targetPage,
            per_page: 10,
        };
        const cacheKey = buildEmployeeListCacheKey(params);
        const cached = requestOptions?.force
            ? null
            : getCachedEmployeeList(cacheKey);

        if (cached) {
            startTransition(() => {
                setEmployees(cached.data);
                setMeta(cached.meta);
                setOptions(cached.options);
            });
            setLoading(false);
            return;
        }

        const requestSequence = ++requestSequenceRef.current;

        try {
            setLoading(true);
            setError("");

            const response = await fetchEmployeesRequest(params);

            if (requestSequence !== requestSequenceRef.current) {
                return;
            }

            startTransition(() => {
                setEmployees(response.data);
                setMeta(response.meta);
                setOptions(response.options);
            });
            setCachedEmployeeList(cacheKey, response);
        } catch {
            if (requestSequence !== requestSequenceRef.current) {
                return;
            }

            setError("Unable to load employees right now.");
        } finally {
            if (requestSequence === requestSequenceRef.current) {
                setLoading(false);
            }
        }
    };

    const confirmDelete = async () => {
        if (!employeeToDelete) {
            return;
        }

        try {
            setDeletingId(employeeToDelete.id);
            await toast.promise(deleteEmployee(employeeToDelete.id), {
                loading: {
                    title: "Deleting employee",
                    description: "Removing the employee record.",
                },
                success: {
                    title: "Employee deleted",
                    description:
                        "The employee record was removed successfully.",
                },
                error: {
                    title: "Delete failed",
                    description: "The employee record could not be removed.",
                },
            });
            invalidateEmployeeListCache();
            setEmployeeToDelete(null);

            const nextPage =
                employees.length === 1 && meta.current_page > 1
                    ? meta.current_page - 1
                    : meta.current_page;

            if (nextPage !== meta.current_page) {
                setMeta((current) => ({ ...current, current_page: nextPage }));
                return;
            }

            await loadEmployees(nextPage);
        } catch {
            setError("Unable to delete this employee.");
        } finally {
            setDeletingId(null);
        }
    };

    const summary = useMemo(() => {
        const activeCount = employees.filter(
            (employee) => employee.employment_status === "active",
        ).length;
        const departmentCount = new Set(
            employees.map((employee) => employee.department),
        ).size;

        return { activeCount, departmentCount };
    }, [employees]);

    const paginationItems = useMemo(
        () => buildPagination(meta.current_page, meta.last_page),
        [meta.current_page, meta.last_page],
    );

    useDataMutationRefresh(["employees"], () => {
        void loadEmployees(meta.current_page, { force: true });
    });

    return (
        <EmployeeWorkspaceShell
            title="Employees"
            description="Manage employee records, keep HR data current, and move between list and page-based forms without leaving the existing workspace experience."
            breadcrumb={["HRIS", "Employees"]}
        >
            <Head title="Employees" />

            <section className="grid gap-4 xl:grid-cols-3">
                <SectionCard>
                    <div className="flex items-center justify-between gap-4">
                        <div>
                            <p className="text-sm text-slate-400">
                                Employees in view
                            </p>
                            <p className="mt-3 text-3xl font-semibold text-foreground">
                                {meta.total}
                            </p>
                        </div>
                        <div className="p-3 border rounded-2xl border-white/10 bg-white/5">
                            <Users2 className="w-5 h-5 text-emerald-300" />
                        </div>
                    </div>
                </SectionCard>
                <SectionCard>
                    <p className="text-sm text-slate-400">
                        Active employees on page
                    </p>
                    <p className="mt-3 text-3xl font-semibold text-foreground">
                        {summary.activeCount}
                    </p>
                    <p className="mt-2 text-sm text-emerald-300">
                        Live from current results
                    </p>
                </SectionCard>
                <SectionCard>
                    <p className="text-sm text-slate-400">
                        Departments represented
                    </p>
                    <p className="mt-3 text-3xl font-semibold text-foreground">
                        {summary.departmentCount}
                    </p>
                    <p className="mt-2 text-sm text-sky-300">
                        Across the current filtered list
                    </p>
                </SectionCard>
            </section>

            <SectionCard className="p-0">
                <div className="p-5 border-b border-white/10">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                        <div>
                            <h2 className="text-xl font-semibold text-foreground">
                                Employee directory
                            </h2>
                            <p className="mt-1 text-sm text-slate-400">
                                Search by employee ID or name, then filter by
                                department and section.
                            </p>
                        </div>
                        <div className="flex gap-2">
                            <Link href="/hris/employees/create" prefetch>
                                <Button className="px-5 text-white h-11 rounded-2xl bg-emerald-500 hover:bg-emerald-400">
                                    <Plus className="w-4 h-4" />
                                    Add employee
                                </Button>
                            </Link>

                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => {
                                    invalidateEmployeeListCache();
                                    void loadEmployees(meta.current_page, {
                                        force: true,
                                    });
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
                        <EmployeeFilters
                            filters={filters}
                            departmentOptions={options.departments}
                            sectionOptions={options.sections}
                            onSearchChange={(value) => {
                                setFilters((current) => ({
                                    ...current,
                                    search: value,
                                }));
                                setMeta((current) => ({
                                    ...current,
                                    current_page: 1,
                                }));
                            }}
                            onDepartmentChange={(value) => {
                                setFilters((current) => ({
                                    ...current,
                                    department: value,
                                }));
                                setMeta((current) => ({
                                    ...current,
                                    current_page: 1,
                                }));
                            }}
                            onSectionChange={(value) => {
                                setFilters((current) => ({
                                    ...current,
                                    section: value,
                                }));
                                setMeta((current) => ({
                                    ...current,
                                    current_page: 1,
                                }));
                            }}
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
                                    Employee
                                </TableHead>
                                <TableHead className="px-4 py-2 font-medium text-slate-500">
                                    Department
                                </TableHead>
                                <TableHead className="px-4 py-2 font-medium text-slate-500">
                                    Status
                                </TableHead>
                                <TableHead className="px-4 py-2 font-medium text-slate-500">
                                    Hire date
                                </TableHead>
                                <TableHead className="px-4 py-2 font-medium text-slate-500">
                                    Salary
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
                                        className="px-4 py-12 text-sm text-center text-slate-400"
                                    >
                                        <span className="inline-flex items-center gap-2">
                                            <LoaderCircle className="w-4 h-4 animate-spin" />
                                            Loading employees...
                                        </span>
                                    </TableCell>
                                </TableRow>
                            ) : employees.length === 0 ? (
                                <TableRow className="border-slate-200/70 dark:border-white/10">
                                    <TableCell
                                        colSpan={6}
                                        className="px-4 py-12 text-sm text-center text-slate-400"
                                    >
                                        No employees matched your filters.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                employees.map((employee) => (
                                    <TableRow
                                        key={employee.id}
                                        className="border-slate-200/70 dark:border-white/10"
                                    >
                                        <TableCell className="px-4 py-4 align-top text-slate-950 dark:text-white">
                                            <div className="font-medium">
                                                {employee.full_name}
                                            </div>
                                            <div className="mt-1 text-sm text-slate-400">
                                                {employee.employee_code}
                                            </div>
                                            <div className="flex flex-col gap-2 mt-3 text-sm text-slate-400 md:hidden">
                                                <span className="inline-flex items-center gap-2">
                                                    <Mail className="h-3.5 w-3.5" />
                                                    {employee.email}
                                                </span>
                                                <span className="inline-flex items-center gap-2">
                                                    <Phone className="h-3.5 w-3.5" />
                                                    {employee.phone ||
                                                        "No phone"}
                                                </span>
                                            </div>
                                        </TableCell>
                                        <TableCell className="px-4 py-4 align-top text-slate-700 dark:text-slate-300">
                                            <div className="text-sm font-medium text-slate-950 dark:text-white">
                                                {employee.department}
                                            </div>
                                            <div className="mt-1 text-sm text-slate-400">
                                                {employee.section ||
                                                    "Unassigned section"}
                                            </div>
                                            <div className="mt-1 text-sm text-slate-500">
                                                {employee.position}
                                            </div>
                                            <div className="flex-col hidden gap-2 mt-3 text-sm text-slate-400 md:flex">
                                                <span className="inline-flex items-center gap-2">
                                                    <Mail className="h-3.5 w-3.5" />
                                                    {employee.email}
                                                </span>
                                                <span className="inline-flex items-center gap-2">
                                                    <Phone className="h-3.5 w-3.5" />
                                                    {employee.phone ||
                                                        "No phone"}
                                                </span>
                                            </div>
                                        </TableCell>
                                        <TableCell className="px-4 py-4 align-top">
                                            <span
                                                className={`inline-flex rounded-full border px-3 py-1 text-xs font-medium capitalize ${employmentStatusTone(employee.employment_status)}`}
                                            >
                                                {employee.employment_status}
                                            </span>
                                        </TableCell>
                                        <TableCell className="px-4 py-4 align-top text-sm text-slate-700 dark:text-slate-300">
                                            {employee.hire_date}
                                        </TableCell>
                                        <TableCell className="px-4 py-4 align-top text-sm text-slate-700 dark:text-slate-300">
                                            {formatCurrency(employee.salary)}
                                        </TableCell>
                                        <TableCell className="px-4 py-4 align-top">
                                            <div className="flex justify-end gap-2">
                                                <Button
                                                    asChild
                                                    variant="outline"
                                                    className="rounded-xl border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 hover:text-white"
                                                >
                                                    <Link
                                                        href={`/hris/employees/${employee.id}/edit`}
                                                    >
                                                        <Edit3 className="w-4 h-4" />
                                                        Edit
                                                    </Link>
                                                </Button>
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    onClick={() =>
                                                        setEmployeeToDelete(
                                                            employee,
                                                        )
                                                    }
                                                    disabled={
                                                        deletingId ===
                                                        employee.id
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
                            ? `Showing ${meta.from} to ${meta.to} of ${meta.total} employees`
                            : "No employees available"}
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
                            {paginationItems.map((item, index) => (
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
                open={!!employeeToDelete}
                onOpenChange={(open) => !open && setEmployeeToDelete(null)}
                title="Delete employee?"
                description={`Are you sure you want to delete this employee${employeeToDelete ? `, ${employeeToDelete.full_name}` : ""}? This action cannot be undone.`}
                confirmText="Confirm Delete"
                onConfirm={confirmDelete}
                loading={deletingId === employeeToDelete?.id}
                icon={TriangleAlert}
                tone="destructive"
            />
        </EmployeeWorkspaceShell>
    );
}

function buildPagination(currentPage: number, lastPage: number) {
    if (lastPage <= 1) {
        return [1];
    }

    const pages = new Set([
        1,
        lastPage,
        currentPage,
        currentPage - 1,
        currentPage + 1,
    ]);
    const sortedPages = Array.from(pages)
        .filter((page) => page >= 1 && page <= lastPage)
        .sort((left, right) => left - right);
    const items: Array<number | "ellipsis"> = [];

    sortedPages.forEach((page, index) => {
        const previous = sortedPages[index - 1];

        if (previous && page - previous > 1) {
            items.push("ellipsis");
        }

        items.push(page);
    });

    return items;
}
