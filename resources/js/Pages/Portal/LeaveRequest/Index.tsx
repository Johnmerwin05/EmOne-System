// @ts-nocheck
import { Head, Link } from "@inertiajs/react";
import {
    Edit3,
    LoaderCircle,
    RefreshCcw,
    Trash2,
    TriangleAlert,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Button } from "@/Components/ui/button";
import { ConfirmationDialog } from "@/Components/ui/confirmation-dialog";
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
import { toast } from "@/lib/toast";
import {
    decideLeaveRequest,
    deleteLeaveRequest,
    fetchLeaveRequests,
} from "@/services/leave-requests";
import type {
    LeaveRequest,
    LeaveRequestFilterValues,
    LeaveRequestListParams,
} from "@/types/leave-request";
import type { PaginationMeta } from "@/types/pagination";

import {
    LeaveMetricCard,
    LeaveRequestFilters,
    PortalLeaveWorkspaceShell,
    PrimaryLeaveCreateButton,
    SectionCard,
    leaveStatusTone,
} from "./shared";

const initialFilters: LeaveRequestFilterValues = {
    search: "",
    status: "",
    leave_type_id: "",
};

const initialMeta: PaginationMeta = {
    current_page: 1,
    last_page: 1,
    per_page: 10,
    total: 0,
    from: null,
    to: null,
};

export default function PortalLeaveRequestIndex() {
    const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
    const [filters, setFilters] =
        useState<LeaveRequestFilterValues>(initialFilters);
    const [meta, setMeta] = useState<PaginationMeta>(initialMeta);
    const [options, setOptions] = useState({ statuses: [], leave_types: [] });
    const [employee, setEmployee] = useState(null);
    const [approvalQueue, setApprovalQueue] = useState<LeaveRequest[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [deletingItem, setDeletingItem] = useState<LeaveRequest | null>(null);
    const [deletingId, setDeletingId] = useState<number | null>(null);
    const [decisionItem, setDecisionItem] = useState<LeaveRequest | null>(null);
    const [decisionType, setDecisionType] = useState<"approve" | "reject">("approve");
    const [processingId, setProcessingId] = useState<number | null>(null);

    useEffect(() => {
        const timeout = window.setTimeout(() => {
            void loadLeaveRequests(meta.current_page);
        }, 250);

        return () => window.clearTimeout(timeout);
    }, [
        filters.search,
        filters.status,
        filters.leave_type_id,
        meta.current_page,
    ]);

    const loadLeaveRequests = async (targetPage = 1) => {
        const params: LeaveRequestListParams = {
            ...filters,
            page: targetPage,
            per_page: 10,
        };

        try {
            setLoading(true);
            setError("");

            const response = await fetchLeaveRequests(params);
            setLeaveRequests(response.data);
            setMeta(response.meta);
            setOptions(response.options);
            setEmployee(response.employee);
            setApprovalQueue(response.approval_queue || []);
        } catch {
            setError("Unable to load your leave requests right now.");
        } finally {
            setLoading(false);
        }
    };

    const submitDecision = async () => {
        if (!decisionItem) return;

        try {
            setProcessingId(decisionItem.id);
            await toast.promise(decideLeaveRequest(decisionItem.id, { decision: decisionType }), {
                loading: {
                    title: decisionType === "approve" ? "Approving leave request" : "Rejecting leave request",
                    description: "Updating the approval workflow.",
                },
                success: {
                    title: decisionType === "approve" ? "Leave request approved" : "Leave request rejected",
                    description: "The leave request workflow was updated.",
                },
                error: {
                    title: "Action failed",
                    description: "The leave request action could not be completed.",
                },
            });
            setDecisionItem(null);
            await loadLeaveRequests(meta.current_page);
        } catch {
            setError("Unable to process this approval action.");
        } finally {
            setProcessingId(null);
        }
    };

    const confirmDelete = async () => {
        if (!deletingItem) return;

        try {
            setDeletingId(deletingItem.id);
            await toast.promise(deleteLeaveRequest(deletingItem.id), {
                loading: {
                    title: "Deleting leave request",
                    description: "Removing your leave request.",
                },
                success: {
                    title: "Leave request deleted",
                    description: "Your leave request was removed successfully.",
                },
                error: {
                    title: "Delete failed",
                    description: "The leave request could not be removed.",
                },
            });
            setDeletingItem(null);
            await loadLeaveRequests(meta.current_page);
        } catch {
            setError("Unable to delete this leave request.");
        } finally {
            setDeletingId(null);
        }
    };

    const summary = useMemo(
        () => ({
            pending: leaveRequests.filter((item) => item.status === "Pending")
                .length,
            approved: leaveRequests.filter((item) => item.status === "Approved")
                .length,
            rejected: leaveRequests.filter((item) => item.status === "Rejected")
                .length,
        }),
        [leaveRequests],
    );

    return (
        <PortalLeaveWorkspaceShell
            title="Leave Request"
            description="Create and track your own leave requests without leaving the employee portal."
            breadcrumb={["Portal", "Leave Request"]}
        >
            <Head title="Leave Request" />

            <section className="grid gap-4 xl:grid-cols-3">
                <LeaveMetricCard
                    value={`${employee?.vacation_leave_balance?.toFixed?.(2) ?? "0.00"} days`}
                    label="Vacation leave balance"
                />
                <LeaveMetricCard
                    value={`${employee?.sick_leave_balance?.toFixed?.(2) ?? "0.00"} days`}
                    label="Sick leave balance"
                />
                <LeaveMetricCard
                    value={summary.pending}
                    label="Pending requests on page"
                />
            </section>

            <SectionCard className="p-0">
                <div className="p-5 border-b border-white/10">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                        <div>
                            <h2 className="text-xl font-semibold text-white">
                                My leave requests
                            </h2>
                            <p className="mt-1 text-sm text-slate-400">
                                Requests are automatically tied to your employee
                                profile and sent through the approval workflow.
                            </p>
                        </div>
                        <div className="flex gap-2">
                            <PrimaryLeaveCreateButton
                                href="/portal/leave-request/create"
                                label="Create Request"
                            />
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() =>
                                    void loadLeaveRequests(meta.current_page)
                                }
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
                        <LeaveRequestFilters
                            filters={filters}
                            statusOptions={options.statuses}
                            leaveTypeOptions={options.leave_types}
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
                            onLeaveTypeChange={(value) => {
                                setFilters((current) => ({
                                    ...current,
                                    leave_type_id: value,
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
                    <Table className="text-left border-separate border-spacing-y-3">
                        <TableHeader>
                            <TableRow className="border-transparent text-xs uppercase tracking-[0.24em] text-slate-500">
                                <TableHead className="px-4 py-2 font-medium text-slate-500">
                                    Type
                                </TableHead>
                                <TableHead className="px-4 py-2 font-medium text-slate-500">
                                    Schedule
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
                                <TableRow className="border-transparent">
                                    <TableCell
                                        colSpan={5}
                                        className="px-4 py-12 text-sm text-center text-slate-400"
                                    >
                                        <span className="inline-flex items-center gap-2">
                                            <LoaderCircle className="w-4 h-4 animate-spin" />
                                            Loading leave requests...
                                        </span>
                                    </TableCell>
                                </TableRow>
                            ) : leaveRequests.length === 0 ? (
                                <TableRow className="border-transparent">
                                    <TableCell
                                        colSpan={5}
                                        className="px-4 py-12 text-sm text-center text-slate-400"
                                    >
                                        No leave requests matched your filters.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                leaveRequests.map((leaveRequest) => (
                                    <TableRow
                                        key={leaveRequest.id}
                                        className="border-transparent bg-slate-950/40 shadow-[0_10px_30px_rgba(0,0,0,0.18)]"
                                    >
                                        <TableCell className="px-4 py-4 align-top border border-r-0 rounded-l-3xl border-white/10">
                                            <div className="font-medium text-white">
                                                {leaveRequest.leave_type}
                                            </div>
                                            <div className="mt-1 text-sm text-slate-400">
                                                {leaveRequest.leave_type_detail
                                                    ?.leave_type_code ||
                                                    "No code"}
                                            </div>
                                        </TableCell>
                                        <TableCell className="px-4 py-4 text-sm align-top border border-x-0 border-white/10 text-slate-300">
                                            <div>
                                                {leaveRequest.start_date} to{" "}
                                                {leaveRequest.end_date}
                                            </div>
                                            <div className="mt-2 text-slate-400">
                                                {leaveRequest.number_of_days}{" "}
                                                day
                                                {leaveRequest.number_of_days !==
                                                1
                                                    ? "s"
                                                    : ""}
                                            </div>
                                        </TableCell>
                                        <TableCell className="px-4 py-4 text-sm align-top border border-x-0 border-white/10 text-slate-300">
                                            <div className="p-3 border rounded-2xl border-white/10 bg-white/5">
                                                {leaveRequest.reason}
                                            </div>
                                        </TableCell>
                                        <TableCell className="px-4 py-4 align-top border border-x-0 border-white/10">
                                            <span
                                                className={`inline-flex rounded-full border px-3 py-1 text-xs font-medium ${leaveStatusTone(leaveRequest.status)}`}
                                            >
                                                {leaveRequest.status}
                                            </span>
                                            <div className="mt-3 space-y-2 text-sm text-slate-400">
                                                <div>
                                                    Submitted:{" "}
                                                    {leaveRequest.submitted_at
                                                        ? new Date(
                                                              leaveRequest.submitted_at,
                                                          ).toLocaleDateString()
                                                        : "Draft"}
                                                </div>
                                                <div>
                                                    Stage:{" "}
                                                    {leaveRequest.current_approval_level ||
                                                        "Completed"}
                                                </div>
                                            </div>
                                        </TableCell>
                                        <TableCell className="px-4 py-4 align-top border border-l-0 rounded-r-3xl border-white/10">
                                            <div className="flex justify-end gap-2">
                                                {leaveRequest.actions
                                                    .can_edit ? (
                                                    <Button
                                                        asChild
                                                        variant="outline"
                                                        className="rounded-xl border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 hover:text-white"
                                                    >
                                                        <Link
                                                            href={`/portal/leave-request/${leaveRequest.id}/edit`}
                                                        >
                                                            <Edit3 className="w-4 h-4" />
                                                            Edit
                                                        </Link>
                                                    </Button>
                                                ) : null}
                                                {leaveRequest.actions
                                                    .can_delete ? (
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        onClick={() =>
                                                            setDeletingItem(
                                                                leaveRequest,
                                                            )
                                                        }
                                                        disabled={
                                                            deletingId ===
                                                            leaveRequest.id
                                                        }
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
                            ? `Showing ${meta.from} to ${meta.to} of ${meta.total} leave requests`
                            : "No leave requests available"}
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

            {approvalQueue.length > 0 ? (
                <SectionCard className="p-0">
                    <div className="border-b border-white/10 p-5">
                        <h2 className="text-xl font-semibold text-white">Approvals waiting for me</h2>
                        <p className="mt-1 text-sm text-slate-400">Requests routed to you by department and section appear here.</p>
                    </div>
                    <div className="px-5 pb-2">
                        <Table className="border-separate border-spacing-y-3 text-left">
                            <TableHeader>
                                <TableRow className="border-transparent text-xs uppercase tracking-[0.24em] text-slate-500">
                                    <TableHead className="px-4 py-2 font-medium text-slate-500">Employee</TableHead>
                                    <TableHead className="px-4 py-2 font-medium text-slate-500">Leave</TableHead>
                                    <TableHead className="px-4 py-2 font-medium text-slate-500">Current Stage</TableHead>
                                    <TableHead className="px-4 py-2 font-medium text-right text-slate-500">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {approvalQueue.map((item) => (
                                    <TableRow key={`approval-${item.id}`} className="border-transparent bg-slate-950/40 shadow-[0_10px_30px_rgba(0,0,0,0.18)]">
                                        <TableCell className="rounded-l-3xl border border-r-0 border-white/10 px-4 py-4 align-top">
                                            <div className="font-medium text-white">{item.employee.full_name}</div>
                                            <div className="mt-1 text-sm text-slate-400">{item.employee.department} / {item.employee.section || "No section"}</div>
                                        </TableCell>
                                        <TableCell className="border border-x-0 border-white/10 px-4 py-4 align-top text-sm text-slate-300">
                                            <div className="font-medium text-white">{item.leave_type}</div>
                                            <div className="mt-1">{item.start_date} to {item.end_date}</div>
                                            <div className="mt-1 text-slate-400">{item.number_of_days} day{item.number_of_days !== 1 ? "s" : ""}</div>
                                        </TableCell>
                                        <TableCell className="border border-x-0 border-white/10 px-4 py-4 align-top text-sm text-slate-300">
                                            <div>{item.current_approval_level || "Completed"}</div>
                                            <div className="mt-2 text-slate-400">{item.reason}</div>
                                        </TableCell>
                                        <TableCell className="rounded-r-3xl border border-l-0 border-white/10 px-4 py-4 align-top">
                                            <div className="flex justify-end gap-2">
                                                <Button type="button" onClick={() => { setDecisionType("approve"); setDecisionItem(item); }} disabled={processingId === item.id} className="rounded-xl bg-emerald-500 text-slate-950 hover:bg-emerald-400">Approve</Button>
                                                <Button type="button" variant="outline" onClick={() => { setDecisionType("reject"); setDecisionItem(item); }} disabled={processingId === item.id} className="rounded-xl border-rose-400/20 bg-rose-400/10 text-rose-200 hover:bg-rose-400/20 hover:text-rose-100">Reject</Button>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                </SectionCard>
            ) : null}

            <ConfirmationDialog
                open={!!deletingItem}
                onOpenChange={(open) => !open && setDeletingItem(null)}
                title="Delete leave request?"
                description={`Are you sure you want to delete this leave request${deletingItem ? ` for ${deletingItem.leave_type}` : ""}? This action cannot be undone.`}
                confirmText="Confirm Delete"
                onConfirm={confirmDelete}
                loading={deletingId === deletingItem?.id}
                icon={TriangleAlert}
                tone="destructive"
            />
            <ConfirmationDialog
                open={!!decisionItem}
                onOpenChange={(open) => !open && setDecisionItem(null)}
                title={decisionType === "approve" ? "Approve leave request?" : "Reject leave request?"}
                description={decisionItem ? `${decisionItem.employee.full_name} requested ${decisionItem.number_of_days} day(s) of ${decisionItem.leave_type}.` : ""}
                confirmText={decisionType === "approve" ? "Approve Request" : "Reject Request"}
                onConfirm={submitDecision}
                loading={processingId === decisionItem?.id}
                tone={decisionType === "approve" ? "default" : "destructive"}
            />
        </PortalLeaveWorkspaceShell>
    );
}
