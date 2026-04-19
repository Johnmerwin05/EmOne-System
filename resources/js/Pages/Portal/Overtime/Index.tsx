// @ts-nocheck
import { Head, Link } from "@inertiajs/react";
import {
    Edit3,
    LoaderCircle,
    RefreshCcw,
    Trash2,
    TriangleAlert,
} from "lucide-react";
import {
    startTransition,
    useCallback,
    useDeferredValue,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";

import { Button } from "@/Components/ui/button";
import { ConfirmationDialog } from "@/Components/ui/confirmation-dialog";
import { useDataMutationRefresh } from "@/lib/data-sync";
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
import { useUserRealtime } from "@/lib/realtime";
import {
    buildListCacheKey,
    getCachedList,
    invalidateListCache,
    setCachedList,
} from "@/lib/list-cache";
import { toast } from "@/lib/toast";
import {
    deleteOvertimeRequest,
    fetchOvertimeRequests,
} from "@/services/overtime-requests";
import type {
    OvertimeRequest,
    OvertimeRequestFilterValues,
    OvertimeRequestListParams,
} from "@/types/overtime-request";
import type { PaginationMeta } from "@/types/pagination";

import {
    OvertimeMetricCard,
    OvertimeRequestFilters,
    PortalOvertimeWorkspaceShell,
    PrimaryOvertimeCreateButton,
    SectionCard,
    overtimeStatusTone,
} from "./shared";

const initialFilters: OvertimeRequestFilterValues = {
    search: "",
    status: "",
    filing_type: "",
};

const initialMeta: PaginationMeta = {
    current_page: 1,
    last_page: 1,
    per_page: 10,
    total: 0,
    from: null,
    to: null,
};

export default function PortalOvertimeRequestIndex({ initialData = null }) {
    const [overtimeRequests, setOvertimeRequests] = useState<OvertimeRequest[]>(
        initialData?.data ?? [],
    );
    const [filters, setFilters] = useState<OvertimeRequestFilterValues>(
        initialData?.filters ?? initialFilters,
    );
    const [meta, setMeta] = useState<PaginationMeta>(
        initialData?.meta ?? initialMeta,
    );
    const [options, setOptions] = useState(
        initialData?.options ?? { statuses: [], filing_types: [] },
    );
    const [employee, setEmployee] = useState(initialData?.employee ?? null);
    const [loading, setLoading] = useState(!initialData);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");
    const [deletingItem, setDeletingItem] = useState<OvertimeRequest | null>(
        null,
    );
    const [deletingId, setDeletingId] = useState<number | null>(null);
    const [hasHydratedInitialData, setHasHydratedInitialData] = useState(
        Boolean(initialData),
    );
    const deferredFilters = useDeferredValue(filters);
    const requestSequenceRef = useRef(0);

    useEffect(() => {
        if (!initialData) {
            return;
        }

        const cacheKey = buildListCacheKey("portal-overtime-requests", {
            ...initialData.filters,
            page: initialData.meta.current_page,
            per_page: initialData.meta.per_page,
        });

        setCachedList(cacheKey, initialData, 30 * 1000);
    }, [initialData]);

    useEffect(() => {
        if (hasHydratedInitialData) {
            setHasHydratedInitialData(false);
            return;
        }

        const timeout = window.setTimeout(() => {
            void loadOvertimeRequests(meta.current_page);
        }, 250);

        return () => window.clearTimeout(timeout);
    }, [
        deferredFilters.search,
        deferredFilters.status,
        deferredFilters.filing_type,
        meta.current_page,
        hasHydratedInitialData,
    ]);

    useUserRealtime(
        useCallback(
            (event) => {
                if (
                    event.type === "overtime.requests.changed" ||
                    event.type === "approvals.changed"
                ) {
                    void loadOvertimeRequests(meta.current_page, {
                        silent: true,
                    });
                }
            },
            [meta.current_page, filters.search, filters.status, filters.filing_type],
        ),
        true,
    );

    const loadOvertimeRequests = async (
        targetPage = 1,
        options?: { silent?: boolean; force?: boolean },
    ) => {
        const params: OvertimeRequestListParams = {
            ...deferredFilters,
            page: targetPage,
            per_page: 10,
        };
        const cacheKey = buildListCacheKey("portal-overtime-requests", params);
        const cached = options?.force ? null : getCachedList(cacheKey);

        if (cached) {
            startTransition(() => {
                setOvertimeRequests(cached.data);
                setMeta(cached.meta);
                setOptions(cached.options);
                setEmployee(cached.employee);
            });
            setLoading(false);
            setRefreshing(false);
            return;
        }

        const requestSequence = ++requestSequenceRef.current;

        try {
            if (options?.silent) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            setError("");
            const response = await fetchOvertimeRequests(params);

            if (requestSequence !== requestSequenceRef.current) {
                return;
            }

            startTransition(() => {
                setOvertimeRequests(response.data);
                setMeta(response.meta);
                setOptions(response.options);
                setEmployee(response.employee);
            });
            setCachedList(cacheKey, response, 30 * 1000);
        } catch {
            if (requestSequence !== requestSequenceRef.current) {
                return;
            }

            setError("Unable to load your overtime requests right now.");
        } finally {
            if (requestSequence === requestSequenceRef.current) {
                setLoading(false);
                setRefreshing(false);
            }
        }
    };

    const confirmDelete = async () => {
        if (!deletingItem) return;

        try {
            setDeletingId(deletingItem.id);
            await toast.promise(deleteOvertimeRequest(deletingItem.id), {
                loading: {
                    title: "Deleting OT request",
                    description: "Removing your overtime request.",
                },
                success: {
                    title: "OT request deleted",
                    description: "Your overtime request was removed successfully.",
                },
                error: {
                    title: "Delete failed",
                    description: "The overtime request could not be removed.",
                },
            });
            invalidateListCache("portal-overtime-requests");
            setDeletingItem(null);
            await loadOvertimeRequests(meta.current_page);
        } catch {
            setError("Unable to delete this overtime request.");
        } finally {
            setDeletingId(null);
        }
    };

    const summary = useMemo(
        () => ({
            pending: overtimeRequests.filter((item) => item.status === "Pending")
                .length,
            approved: overtimeRequests.filter((item) => item.status === "Approved")
                .length,
            delayed: overtimeRequests.filter((item) => item.filing_type === "delayed")
                .length,
        }),
        [overtimeRequests],
    );

    useDataMutationRefresh(["portal-overtime-requests"], () => {
        void loadOvertimeRequests(meta.current_page, {
            silent: true,
            force: true,
        });
    });

    return (
        <PortalOvertimeWorkspaceShell
            title="OT Request"
            description="File and track overtime requests using the same approval flow style used across the portal."
            breadcrumb={["Portal", "OT Request"]}
        >
            <Head title="OT Request" />

            <section className="grid gap-4 xl:grid-cols-3">
                <OvertimeMetricCard
                    value={summary.pending}
                    label="Pending requests on page"
                />
                <OvertimeMetricCard
                    value={summary.approved}
                    label="Approved requests on page"
                />
                <OvertimeMetricCard
                    value={summary.delayed}
                    label="Delayed filings on page"
                />
            </section>

            <SectionCard className="flex flex-col p-0">
                <div className="p-5 border-b border-white/10">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                        <div>
                            <h2 className="text-xl font-semibold text-foreground">
                                My OT requests
                            </h2>
                            <p className="mt-1 text-sm text-slate-400">
                                Requests are tied to your employee profile and sent through the standard approval workflow.
                            </p>
                        </div>
                        <div className="flex gap-2">
                            <PrimaryOvertimeCreateButton
                                href="/portal/overtime/create"
                                label="Create Request"
                            />
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() =>
                                    void loadOvertimeRequests(meta.current_page, {
                                        force: true,
                                    })
                                }
                                className="h-11 rounded-2xl border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 hover:text-white"
                            >
                                <RefreshCcw
                                    className={`h-4 w-4 ${loading || refreshing ? "animate-spin" : ""}`}
                                />
                                Refresh
                            </Button>
                        </div>
                    </div>
                    <div className="mt-5">
                        <OvertimeRequestFilters
                            filters={filters}
                            statusOptions={options.statuses}
                            filingTypeOptions={options.filing_types}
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
                            onStatusChange={(value) => {
                                setFilters((current) => ({
                                    ...current,
                                    status: value,
                                }));
                                setMeta((current) => ({
                                    ...current,
                                    current_page: 1,
                                }));
                            }}
                            onFilingTypeChange={(value) => {
                                setFilters((current) => ({
                                    ...current,
                                    filing_type: value,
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
                                    OT Date
                                </TableHead>
                                <TableHead className="px-4 py-2 font-medium text-slate-500">
                                    Filing
                                </TableHead>
                                <TableHead className="px-4 py-2 font-medium text-slate-500">
                                    Reason
                                </TableHead>
                                <TableHead className="px-4 py-2 font-medium text-slate-500">
                                    Status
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
                                            Loading OT requests...
                                        </span>
                                    </TableCell>
                                </TableRow>
                            ) : overtimeRequests.length === 0 ? (
                                <TableRow className="border-slate-200/70 dark:border-white/10">
                                    <TableCell
                                        colSpan={5}
                                        className="px-4 py-12 text-sm text-center text-slate-400"
                                    >
                                        No OT requests matched your filters.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                overtimeRequests.map((overtimeRequest) => (
                                    <TableRow
                                        key={overtimeRequest.id}
                                        className="border-slate-200/70 dark:border-white/10"
                                    >
                                        <TableCell className="px-4 py-4 align-top text-slate-950 dark:text-white">
                                            <div className="font-medium">
                                                {overtimeRequest.overtime_date}
                                            </div>
                                            <div className="mt-1 text-sm text-slate-400">
                                                {formatDisplayTime(overtimeRequest.start_time)} - {formatDisplayTime(overtimeRequest.end_time)}
                                            </div>
                                        </TableCell>
                                        <TableCell className="px-4 py-4 text-sm align-top text-slate-700 dark:text-slate-300">
                                            <div>{overtimeRequest.filing_type_label}</div>
                                            <div className="mt-2 text-slate-400">
                                                {employee?.department || "Department unavailable"}
                                                {employee?.section ? ` / ${employee.section}` : ""}
                                            </div>
                                        </TableCell>
                                        <TableCell className="px-4 py-4 text-sm align-top text-slate-700 dark:text-slate-300">
                                            <div className="max-w-xl">
                                                {overtimeRequest.reason}
                                            </div>
                                        </TableCell>
                                        <TableCell className="px-4 py-4 align-top">
                                            <span
                                                className={`inline-flex rounded-full border px-3 py-1 text-xs font-medium ${overtimeStatusTone(overtimeRequest.status)}`}
                                            >
                                                {overtimeRequest.status}
                                            </span>
                                            <div className="mt-3 space-y-2 text-sm text-slate-400">
                                                <div>
                                                    Submitted:{" "}
                                                    {overtimeRequest.submitted_at
                                                        ? new Date(
                                                              overtimeRequest.submitted_at,
                                                          ).toLocaleDateString()
                                                        : "Draft"}
                                                </div>
                                                <div>
                                                    Stage:{" "}
                                                    {overtimeRequest.current_approval_level ||
                                                        "Completed"}
                                                </div>
                                            </div>
                                        </TableCell>
                                        <TableCell className="px-4 py-4 align-top">
                                            <div className="flex justify-end gap-2">
                                                {overtimeRequest.actions.can_edit ? (
                                                    <Button
                                                        asChild
                                                        variant="outline"
                                                        className="rounded-xl border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 hover:text-white"
                                                    >
                                                        <Link
                                                            href={`/portal/overtime/${overtimeRequest.id}/edit`}
                                                        >
                                                            <Edit3 className="w-4 h-4" />
                                                            Edit
                                                        </Link>
                                                    </Button>
                                                ) : null}
                                                {overtimeRequest.actions.can_delete ? (
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        onClick={() =>
                                                            setDeletingItem(overtimeRequest)
                                                        }
                                                        disabled={deletingId === overtimeRequest.id}
                                                        className="rounded-xl border-rose-400/20 bg-rose-400/10 text-rose-200 hover:bg-rose-400/20 hover:text-rose-100"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                        Delete
                                                    </Button>
                                                ) : null}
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
                            ? `Showing ${meta.from} to ${meta.to} of ${meta.total} OT requests`
                            : "No OT requests available"}
                    </p>
                    <Pagination>
                        <PaginationContent>
                            <PaginationItem>
                                <PaginationPrevious
                                    disabled={meta.current_page <= 1 || loading}
                                    onClick={() =>
                                        setMeta((current) => ({
                                            ...current,
                                            current_page: Math.max(1, current.current_page - 1),
                                        }))
                                    }
                                />
                            </PaginationItem>
                            {buildPagination(meta.current_page, meta.last_page).map(
                                (item, index) => (
                                    <PaginationItem key={`${item}-${index}`}>
                                        {item === "ellipsis" ? (
                                            <PaginationEllipsis />
                                        ) : (
                                            <PaginationLink
                                                isActive={item === meta.current_page}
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
                                ),
                            )}
                            <PaginationItem>
                                <PaginationNext
                                    disabled={meta.current_page >= meta.last_page || loading}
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
                open={!!deletingItem}
                onOpenChange={(open) => !open && setDeletingItem(null)}
                title="Delete OT request?"
                description={`Are you sure you want to delete this OT request${deletingItem ? ` for ${deletingItem.overtime_date}` : ""}? This action cannot be undone.`}
                confirmText="Confirm Delete"
                onConfirm={confirmDelete}
                loading={deletingId === deletingItem?.id}
                icon={TriangleAlert}
                tone="destructive"
            />
        </PortalOvertimeWorkspaceShell>
    );
}

function formatDisplayTime(value: string) {
    if (!value || !/^\d{2}:\d{2}$/.test(value)) {
        return value || "N/A";
    }

    const [hourString, minute] = value.split(":");
    const hour = Number(hourString);
    const period = hour >= 12 ? "PM" : "AM";
    const normalizedHour = hour % 12 || 12;

    return `${String(normalizedHour).padStart(2, "0")}:${minute} ${period}`;
}
