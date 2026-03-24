// @ts-nocheck
import * as React from "react";
import { Link } from "@inertiajs/react";
import { CalendarRange, Plus, Search } from "lucide-react";

import { Button } from "@/Components/ui/button";
import { Input } from "@/Components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/Components/ui/select";
import { ManagementWorkspaceShell, SectionCard } from "@/Pages/HRIS/shared";
import type { LeaveRequestFilterValues, LeaveRequestFormValues } from "@/types/leave-request";

export const ALL_STATUSES_VALUE = "__all_statuses__";
export const ALL_LEAVE_TYPES_VALUE = "__all_leave_types__";

export const emptyLeaveRequestForm: LeaveRequestFormValues = {
    leave_type_id: "",
    start_date: "",
    end_date: "",
    number_of_days: "1",
    reason: "",
};

export function buildLeaveRequestForm(values?: Partial<LeaveRequestFormValues> | null): LeaveRequestFormValues {
    return {
        ...emptyLeaveRequestForm,
        ...values,
    };
}

export function leaveStatusTone(status: string): string {
    switch (status) {
        case "Approved":
            return "border-emerald-400/20 bg-emerald-400/10 text-emerald-200";
        case "Rejected":
            return "border-rose-400/20 bg-rose-400/10 text-rose-200";
        case "Pending":
            return "border-amber-400/20 bg-amber-400/10 text-amber-200";
        default:
            return "border-white/10 bg-white/5 text-slate-200";
    }
}

export function PortalLeaveWorkspaceShell({ title, description, breadcrumb, children, contentClassName }: { title: string; description: string; breadcrumb: string[]; children: React.ReactNode; contentClassName?: string; }) {
    return (
        <ManagementWorkspaceShell
            title={title}
            description={description}
            eyebrow="Employee portal"
            breadcrumb={breadcrumb}
            contentClassName={contentClassName}
        >
            {children}
        </ManagementWorkspaceShell>
    );
}

export function LeaveRequestFilters({ filters, statusOptions, leaveTypeOptions, onSearchChange, onStatusChange, onLeaveTypeChange }: { filters: LeaveRequestFilterValues; statusOptions: string[]; leaveTypeOptions: Array<{ id: number; label: string }>; onSearchChange: (value: string) => void; onStatusChange: (value: string) => void; onLeaveTypeChange: (value: string) => void; }) {
    return (
        <div className="grid gap-3 xl:grid-cols-[1.2fr_0.6fr_0.6fr]">
            <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <Input value={filters.search} onChange={(event) => onSearchChange(event.target.value)} placeholder="Search by reason or leave type" className="h-11 rounded-2xl border-white/10 bg-slate-950/50 pl-10 text-white placeholder:text-slate-500" />
            </div>
            <Select value={filters.status || undefined} onValueChange={(value) => onStatusChange(value === ALL_STATUSES_VALUE ? "" : value)}>
                <SelectTrigger><SelectValue placeholder="All statuses" /></SelectTrigger>
                <SelectContent>
                    <SelectItem value={ALL_STATUSES_VALUE}>All statuses</SelectItem>
                    {statusOptions.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
                </SelectContent>
            </Select>
            <Select value={filters.leave_type_id || undefined} onValueChange={(value) => onLeaveTypeChange(value === ALL_LEAVE_TYPES_VALUE ? "" : value)}>
                <SelectTrigger><SelectValue placeholder="All leave types" /></SelectTrigger>
                <SelectContent>
                    <SelectItem value={ALL_LEAVE_TYPES_VALUE}>All leave types</SelectItem>
                    {leaveTypeOptions.map((item) => <SelectItem key={item.id} value={String(item.id)}>{item.label}</SelectItem>)}
                </SelectContent>
            </Select>
        </div>
    );
}

export function PrimaryLeaveCreateButton({ href, label }: { href: string; label: string; }) {
    return (
        <Link href={href}>
            <Button className="h-11 rounded-2xl bg-emerald-500 px-5 text-white hover:bg-emerald-400">
                <Plus className="h-4 w-4" />
                {label}
            </Button>
        </Link>
    );
}

export function LeaveMetricCard({ value, label }: { value: React.ReactNode; label: string; }) {
    return (
        <SectionCard>
            <div className="flex items-center justify-between gap-4">
                <div>
                    <p className="text-sm text-slate-400">{label}</p>
                    <p className="mt-3 text-3xl font-semibold text-white">{value}</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
                    <CalendarRange className="h-5 w-5 text-emerald-300" />
                </div>
            </div>
        </SectionCard>
    );
}

export { SectionCard };
