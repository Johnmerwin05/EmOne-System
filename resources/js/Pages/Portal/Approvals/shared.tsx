// @ts-nocheck
import * as React from "react";
import { Search, ShieldCheck } from "lucide-react";

import { Input } from "@/Components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/Components/ui/select";
import { LeaveMetricCard, PortalLeaveWorkspaceShell, SectionCard, leaveStatusTone } from "@/Pages/Portal/LeaveRequest/shared";
import type { PortalApprovalFilterValues } from "@/types/portal-approval";

export const ALL_APPROVAL_STATUSES_VALUE = "__all_approval_statuses__";
export const ALL_REQUEST_TYPES_VALUE = "__all_request_types__";

export function ApprovalWorkspaceShell({
    title,
    description,
    children,
}: {
    title: string;
    description: string;
    children: React.ReactNode;
}) {
    return (
        <PortalLeaveWorkspaceShell
            title={title}
            description={description}
            breadcrumb={["Portal", "Approvals"]}
        >
            {children}
        </PortalLeaveWorkspaceShell>
    );
}

export function ApprovalFilters({
    filters,
    statusOptions,
    requestTypeOptions,
    onSearchChange,
    onStatusChange,
    onRequestTypeChange,
}: {
    filters: PortalApprovalFilterValues;
    statusOptions: string[];
    requestTypeOptions: Array<{ value: string; label: string }>;
    onSearchChange: (value: string) => void;
    onStatusChange: (value: string) => void;
    onRequestTypeChange: (value: string) => void;
}) {
    return (
        <div className="grid gap-3 xl:grid-cols-[1.2fr_0.6fr_0.6fr]">
            <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <Input
                    value={filters.search}
                    onChange={(event) => onSearchChange(event.target.value)}
                    placeholder="Search by employee, request type, or reason"
                    className="h-11 rounded-2xl border-white/10 bg-slate-950/50 pl-10 text-white placeholder:text-slate-500"
                />
            </div>
            <Select
                value={filters.status || undefined}
                onValueChange={(value) =>
                    onStatusChange(value === ALL_APPROVAL_STATUSES_VALUE ? "" : value)
                }
            >
                <SelectTrigger>
                    <SelectValue placeholder="All statuses" />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value={ALL_APPROVAL_STATUSES_VALUE}>All statuses</SelectItem>
                    {statusOptions.map((item) => (
                        <SelectItem key={item} value={item}>
                            {item}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
            <Select
                value={filters.request_type || undefined}
                onValueChange={(value) =>
                    onRequestTypeChange(value === ALL_REQUEST_TYPES_VALUE ? "" : value)
                }
            >
                <SelectTrigger>
                    <SelectValue placeholder="All request types" />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value={ALL_REQUEST_TYPES_VALUE}>All request types</SelectItem>
                    {requestTypeOptions.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                            {item.label}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
    );
}

export function ApprovalScopeCard({
    title,
    description,
}: {
    title: string;
    description: string;
}) {
    return (
        <SectionCard>
            <div className="flex items-start justify-between gap-4">
                <div>
                    <p className="text-sm text-slate-400">Approval scope</p>
                    <h2 className="mt-2 text-xl font-semibold text-white">{title}</h2>
                    <p className="mt-2 text-sm leading-6 text-slate-300">{description}</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
                    <ShieldCheck className="h-5 w-5 text-emerald-300" />
                </div>
            </div>
        </SectionCard>
    );
}

export { LeaveMetricCard, SectionCard, leaveStatusTone };
