// @ts-nocheck
import axios from "axios";
import { Head } from "@inertiajs/react";
import {
    CheckCheck,
    LoaderCircle,
    RefreshCcw,
    TimerReset,
    TriangleAlert,
    XCircle,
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
import {
    buildListCacheKey,
    getCachedList,
    invalidateListCache,
    setCachedList,
} from "@/lib/list-cache";
import { buildPagination } from "@/lib/pagination";
import { useUserRealtime } from "@/lib/realtime";
import { toast } from "@/lib/toast";
import { decideLeaveRequest } from "@/services/leave-requests";
import { decideOvertimeRequest } from "@/services/overtime-requests";
import { fetchPortalApprovals } from "@/services/portal-approvals";
import type { PaginationMeta } from "@/types/pagination";
import type {
    PortalApprovalCollectionResponse,
    PortalApprovalFilterValues,
    PortalApprovalListParams,
} from "@/types/portal-approval";
import type { ApprovalRequest } from "@/types/portal-approval";

import {
    ApprovalFilters,
    ApprovalScopeCard,
    ApprovalWorkspaceShell,
    LeaveMetricCard,
    SectionCard,
    leaveStatusTone,
} from "./shared";

const initialFilters: PortalApprovalFilterValues = {
    search: "",
    status: "",
    request_type: "",
};

const initialMeta: PaginationMeta = {
    current_page: 1,
    last_page: 1,
    per_page: 10,
    total: 0,
    from: null,
    to: null,
};

const initialResponseState: Pick<
    PortalApprovalCollectionResponse,
    "summary" | "permissions" | "options" | "sources" | "polling"
> = {
    summary: {
        pending: 0,
        approved: 0,
        rejected: 0,
        actionable: 0,
    },
    permissions: {
        can_decide: false,
        role_scope: "My requests",
        role_scope_description:
            "You can only view requests that you submitted.",
        can_view_team_requests: false,
    },
    options: {
        statuses: [],
        request_types: [],
    },
    sources: {
        leave_enabled: true,
        overtime_enabled: false,
    },
    polling: {
        interval_ms: 15000,
    },
};

export default function PortalApprovalsIndex({ initialData = null }) {
    const [items, setItems] = useState<ApprovalRequest[]>(initialData?.data ?? []);
    const [filters, setFilters] = useState<PortalApprovalFilterValues>(
        initialData?.filters ?? initialFilters,
    );
    const [meta, setMeta] = useState<PaginationMeta>(
        initialData?.meta ?? initialMeta,
    );
    const [responseState, setResponseState] = useState(
        initialData
            ? {
                  summary: initialData.summary,
                  permissions: initialData.permissions,
                  options: initialData.options,
                  sources: initialData.sources,
                  polling: initialData.polling,
              }
            : initialResponseState,
    );
    const [loading, setLoading] = useState(!initialData);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");
    const [decisionItem, setDecisionItem] = useState<ApprovalRequest | null>(null);
    const [decisionType, setDecisionType] = useState<"approve" | "reject">(
        "approve",
    );
    const [processingId, setProcessingId] = useState<number | null>(null);
    const [hasHydratedInitialData, setHasHydratedInitialData] = useState(
        Boolean(initialData),
    );
    const deferredFilters = useDeferredValue(filters);
    const requestSequenceRef = useRef(0);

    useEffect(() => {
        if (!initialData) {
            return;
        }

        const cacheKey = buildListCacheKey("portal-approvals", {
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
            void loadApprovals(meta.current_page);
        }, 250);

        return () => window.clearTimeout(timeout);
    }, [
        deferredFilters.search,
        deferredFilters.status,
        deferredFilters.request_type,
        meta.current_page,
        hasHydratedInitialData,
    ]);

    useEffect(() => {
        if (window.Echo) {
            return;
        }

        const interval = window.setInterval(() => {
            if (document.visibilityState !== "visible") {
                return;
            }

            void loadApprovals(meta.current_page, { silent: true });
        }, responseState.polling.interval_ms);

        return () => window.clearInterval(interval);
    }, [meta.current_page, responseState.polling.interval_ms]);

    useUserRealtime(
        useCallback(
            (event) => {
                if (
                    event.type === "approvals.changed" ||
                    event.type === "leave.requests.changed"
                ) {
                    void loadApprovals(meta.current_page, { silent: true });
                }
            },
            [
                meta.current_page,
                filters.search,
                filters.status,
                filters.request_type,
            ],
        ),
        true,
    );

    const loadApprovals = async (
        targetPage = 1,
        options?: { silent?: boolean; force?: boolean },
    ) => {
        const params: PortalApprovalListParams = {
            ...deferredFilters,
            page: targetPage,
            per_page: 10,
        };
        const cacheKey = buildListCacheKey("portal-approvals", params);
        const cached = options?.force
            ? null
            : getCachedList<PortalApprovalCollectionResponse>(cacheKey);

        if (cached) {
            startTransition(() => {
                setItems(cached.data);
                setMeta(cached.meta);
                setResponseState({
                    summary: cached.summary,
                    permissions: cached.permissions,
                    options: cached.options,
                    sources: cached.sources,
                    polling: cached.polling,
                });
            });
            setLoading(false);
            setRefreshing(false);
            return;
        }

        const requestSequence = ++requestSequenceRef.current;

        try {
            setError("");
            if (options?.silent) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            const response = await fetchPortalApprovals(params);
            if (requestSequence !== requestSequenceRef.current) {
                return;
            }

            startTransition(() => {
                setItems(response.data);
                setMeta(response.meta);
                setResponseState({
                    summary: response.summary,
                    permissions: response.permissions,
                    options: response.options,
                    sources: response.sources,
                    polling: response.polling,
                });
            });
            setCachedList(cacheKey, response, 30 * 1000);
        } catch {
            if (requestSequence !== requestSequenceRef.current) {
                return;
            }

            setError("Unable to load approval requests right now.");
        } finally {
            if (requestSequence === requestSequenceRef.current) {
                setLoading(false);
                setRefreshing(false);
            }
        }
    };

    const updateItemLocally = (
        target: ApprovalRequest,
        status: "Approved" | "Rejected",
    ) => {
        setItems((current) =>
            current.map((item) =>
                item.id === target.id
                    ? {
                          ...item,
                          status,
                          current_approval_level: null,
                          actions: {
                              ...item.actions,
                              can_decide: false,
                          },
                      }
                    : item,
            ),
        );

        setResponseState((current) => ({
            ...current,
            summary: {
                ...current.summary,
                pending: Math.max(0, current.summary.pending - 1),
                approved:
                    status === "Approved"
                        ? current.summary.approved + 1
                        : current.summary.approved,
                rejected:
                    status === "Rejected"
                        ? current.summary.rejected + 1
                        : current.summary.rejected,
                actionable: Math.max(0, current.summary.actionable - 1),
            },
        }));
    };

    const submitDecision = async () => {
        if (!decisionItem) return;

        const target = decisionItem;
        const nextStatus = decisionType === "approve" ? "Approved" : "Rejected";

        if (
            decisionType === "approve" &&
            target.approval_checks?.has_sufficient_balance === false
        ) {
            setError(
                target.approval_checks.balance_message ||
                    "The employee does not have enough leave balance for approval.",
            );
            setDecisionItem(null);
            return;
        }

        updateItemLocally(target, nextStatus);

        try {
            setProcessingId(target.id);
            await toast.promise(
                target.request_type === "overtime"
                    ? decideOvertimeRequest(target.id, { decision: decisionType })
                    : decideLeaveRequest(target.id, { decision: decisionType }),
                {
                    loading: {
                        title:
                            decisionType === "approve"
                                ? "Approving request"
                                : "Rejecting request",
                        description: "Updating the approval workflow.",
                    },
                    success: {
                        title:
                            decisionType === "approve"
                                ? "Request approved"
                                : "Request rejected",
                        description: "The approval list has been updated.",
                    },
                    error: {
                        title: "Action failed",
                        description: "The request could not be updated.",
                    },
                },
            );
            invalidateListCache("portal-approvals");
            setDecisionItem(null);
            await loadApprovals(meta.current_page, { silent: true });
        } catch (error) {
            setError(extractApprovalError(error));
            await loadApprovals(meta.current_page);
        } finally {
            setProcessingId(null);
        }
    };

    const requestTypeSummary = useMemo(() => {
        if (responseState.sources.overtime_enabled) {
            return "Leave and OT requests are synced into this queue.";
        }

        return "Leave requests are live now. Overtime requests will appear here once the OT workflow is connected.";
    }, [responseState.sources.overtime_enabled]);

    useDataMutationRefresh(["portal-approvals"], () => {
        void loadApprovals(meta.current_page, {
            silent: true,
            force: true,
        });
    });

    return (
        <ApprovalWorkspaceShell
            title="Approvals"
            description="Review request status in one place and act on items routed to your approval scope."
        >
            <Head title="Approvals" />

            <section className="grid gap-4 xl:grid-cols-4">
                <LeaveMetricCard
                    value={responseState.summary.pending}
                    label="Pending requests"
                />
                <LeaveMetricCard
                    value={responseState.summary.approved}
                    label="Approved requests"
                />
                <LeaveMetricCard
                    value={responseState.summary.rejected}
                    label="Rejected requests"
                />
                <LeaveMetricCard
                    value={responseState.summary.actionable}
                    label="Awaiting your action"
                />
            </section>

            <ApprovalScopeCard
                title={responseState.permissions.role_scope}
                description={responseState.permissions.role_scope_description}
            />

            <SectionCard className="p-0">
                <div className="p-5 border-b border-white/10">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                        <div>
                            <h2 className="text-xl font-semibold text-foreground">
                                Request approval queue
                            </h2>
                            <p className="mt-1 text-sm text-slate-400">
                                {requestTypeSummary}
                            </p>
                        </div>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() =>
                                void loadApprovals(meta.current_page, {
                                    silent: true,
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
                    <div className="mt-5">
                        <ApprovalFilters
                            filters={filters}
                            statusOptions={responseState.options.statuses}
                            requestTypeOptions={
                                responseState.options.request_types
                            }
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
                            onRequestTypeChange={(value) => {
                                setFilters((current) => ({
                                    ...current,
                                    request_type: value,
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
                                    Request
                                </TableHead>
                                <TableHead className="px-4 py-2 font-medium text-slate-500">
                                    Date(s)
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
                                            Loading approval requests...
                                        </span>
                                    </TableCell>
                                </TableRow>
                            ) : items.length === 0 ? (
                                <TableRow className="border-slate-200/70 dark:border-white/10">
                                    <TableCell
                                        colSpan={5}
                                        className="px-4 py-12 text-sm text-center text-slate-400"
                                    >
                                        No requests matched your current scope
                                        and filters.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                items.map((item) => (
                                    <TableRow
                                        key={item.id}
                                        className="border-slate-200/70 dark:border-white/10"
                                    >
                                        <TableCell className="px-4 py-4 align-top text-slate-950 dark:text-white">
                                            <div className="font-medium">
                                                {item.employee.full_name}
                                            </div>
                                            <div className="mt-1 text-sm text-slate-400">
                                                {item.employee.department} /{" "}
                                                {item.employee.section ||
                                                    "No section"}
                                            </div>
                                        </TableCell>
                                        <TableCell className="px-4 py-4 text-sm align-top text-slate-700 dark:text-slate-300">
                                            <div className="font-medium text-slate-950 dark:text-white">
                                                {item.request_type_label ||
                                                    "Request"}
                                            </div>
                                            <div className="mt-1">
                                                {item.leave_type}
                                            </div>
                                            {item.request_type === "overtime" ? (
                                                <div className="mt-2 text-slate-400">
                                                    {item.filing_type_label} • {item.requested_hours} hour(s)
                                                </div>
                                            ) : null}
                                            <div className="mt-2 text-slate-400">
                                                {item.reason}
                                            </div>
                                        </TableCell>
                                        <TableCell className="px-4 py-4 text-sm align-top text-slate-700 dark:text-slate-300">
                                            <div>
                                                {item.request_type === "overtime"
                                                    ? item.overtime_date
                                                    : `${item.start_date} to ${item.end_date}`}
                                            </div>
                                            <div className="mt-2 text-slate-400">
                                                {item.request_type === "overtime"
                                                    ? `${item.requested_hours} hour(s) requested`
                                                    : `${item.number_of_days} day${item.number_of_days !== 1 ? "s" : ""}`}
                                            </div>
                                        </TableCell>
                                        <TableCell className="px-4 py-4 align-top">
                                            <span
                                                className={`inline-flex rounded-full border px-3 py-1 text-xs font-medium ${leaveStatusTone(item.status)}`}
                                            >
                                                {item.status}
                                            </span>
                                            <div className="mt-3 space-y-2 text-sm text-slate-400">
                                                <div>
                                                    Stage:{" "}
                                                    {item.current_approval_level ||
                                                        "Completed"}
                                                </div>
                                                <div>
                                                    Submitted:{" "}
                                                    {item.submitted_at
                                                        ? new Date(
                                                              item.submitted_at,
                                                          ).toLocaleDateString()
                                                        : "Draft"}
                                                </div>
                                                {item.approval_checks
                                                    ?.has_sufficient_balance ===
                                                false ? (
                                                    <div className="px-3 py-2 border rounded-2xl border-amber-400/20 bg-amber-400/10 text-amber-200">
                                                        {
                                                            item.approval_checks
                                                                .balance_message
                                                        }
                                                    </div>
                                                ) : null}
                                            </div>
                                        </TableCell>
                                        <TableCell className="px-4 py-4 align-top">
                                            {item.actions.can_decide ? (
                                                <div className="flex justify-end gap-2">
                                                    <Button
                                                        type="button"
                                                        onClick={() => {
                                                            setDecisionType(
                                                                "approve",
                                                            );
                                                            setDecisionItem(
                                                                item,
                                                            );
                                                        }}
                                                        disabled={
                                                            processingId ===
                                                                item.id ||
                                                            item.approval_checks
                                                                ?.has_sufficient_balance ===
                                                                false
                                                        }
                                                        className="text-white rounded-xl bg-emerald-500 hover:bg-emerald-400"
                                                    >
                                                        <CheckCheck className="w-4 h-4" />
                                                        Approve
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        onClick={() => {
                                                            setDecisionType(
                                                                "reject",
                                                            );
                                                            setDecisionItem(
                                                                item,
                                                            );
                                                        }}
                                                        disabled={
                                                            processingId ===
                                                            item.id
                                                        }
                                                        className="rounded-xl border-rose-400/20 bg-rose-400/10 text-rose-200 hover:bg-rose-400/20 hover:text-rose-100"
                                                    >
                                                        <XCircle className="w-4 h-4" />
                                                        Reject
                                                    </Button>
                                                </div>
                                            ) : (
                                                <div className="flex justify-end">
                                                    <span className="inline-flex items-center gap-2 px-3 py-1 text-xs border rounded-full border-white/10 bg-white/5 text-slate-400">
                                                        <TimerReset className="h-3.5 w-3.5" />
                                                        View only
                                                    </span>
                                                </div>
                                            )}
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
                            ? `Showing ${meta.from} to ${meta.to} of ${meta.total} requests`
                            : "No requests available"}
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
                open={!!decisionItem}
                onOpenChange={(open) => !open && setDecisionItem(null)}
                title={
                    decisionType === "approve"
                        ? "Approve request?"
                        : "Reject request?"
                }
                description={
                    decisionItem
                        ? decisionType === "approve" &&
                          decisionItem.approval_checks
                              ?.has_sufficient_balance === false
                            ? `${decisionItem.approval_checks.balance_message} Available: ${decisionItem.approval_checks.available_balance?.toFixed?.(2) ?? "0.00"} day(s). Required: ${decisionItem.approval_checks.required_balance?.toFixed?.(2) ?? "0.00"} day(s).`
                            : `${decisionItem.employee.full_name} submitted ${decisionItem.request_type_label || "a request"} for ${decisionItem.request_type === "overtime" ? decisionItem.overtime_date : `${decisionItem.start_date} to ${decisionItem.end_date}`}.`
                        : ""
                }
                confirmText={
                    decisionType === "approve"
                        ? "Approve Request"
                        : "Reject Request"
                }
                onConfirm={submitDecision}
                loading={processingId === decisionItem?.id}
                confirmDisabled={
                    decisionType === "approve" &&
                    decisionItem?.approval_checks?.has_sufficient_balance ===
                        false
                }
                icon={decisionType === "approve" ? undefined : TriangleAlert}
                tone={decisionType === "approve" ? "default" : "destructive"}
            />
        </ApprovalWorkspaceShell>
    );
}

function extractApprovalError(error: unknown): string {
    if (axios.isAxiosError(error)) {
        const message = error.response?.data?.message;
        const validationErrors = error.response?.data?.errors;

        if (typeof message === "string" && message.trim() !== "") {
            return message;
        }

        if (validationErrors && typeof validationErrors === "object") {
            for (const fieldErrors of Object.values(validationErrors)) {
                if (
                    Array.isArray(fieldErrors) &&
                    typeof fieldErrors[0] === "string"
                ) {
                    return fieldErrors[0];
                }
            }
        }
    }

    return "Unable to process this approval action.";
}
