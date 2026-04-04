// @ts-nocheck
import * as React from "react";
import { Link } from "@inertiajs/react";
import { Plus, Search } from "lucide-react";

import { Button } from "@/Components/ui/button";
import { Input } from "@/Components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/Components/ui/select";
import type {
    EmployeeFilterValues,
    EmployeeFormValues,
} from "@/types/employee";
import { ManagementWorkspaceShell, SectionCard } from "@/Pages/HRIS/shared";

export const ALL_DEPARTMENTS_VALUE = "__all_departments__";
export const ALL_SECTIONS_VALUE = "__all_sections__";

export const EMPLOYMENT_STATUSES = [
    { value: "regular", label: "Regular" },
    { value: "probation", label: "Probation" },
    { value: "contractual", label: "Contractual" },
    { value: "awol", label: "Awol" },
    { value: "resigned", label: "Resigned" },
    { value: "terminated", label: "Terminated" },
];

export const emptyEmployeeForm: EmployeeFormValues = {
    employee_code: "",
    first_name: "",
    middle_name: "",
    last_name: "",
    email: "",
    phone: "",
    department: "",
    section: "",
    position: "",
    employment_status: "regular",
    standard_timezone: "UTC",
    hire_date: "",
    salary: "",
    address: "",
    notes: "",
    create_account: false,
    account_user_id: "",
    account_username: "",
    account_email_source: "employee",
    account_email: "",
    account_password: "",
    account_password_confirmation: "",
    role_id: "",
};

export function buildEmployeeForm(
    values?: Partial<EmployeeFormValues> | null,
): EmployeeFormValues {
    const normalizedValues = values
        ? Object.fromEntries(
              Object.entries(values).map(([key, value]) => [
                  key,
                  value ?? emptyEmployeeForm[key],
              ]),
          )
        : {};

    return {
        ...emptyEmployeeForm,
        ...normalizedValues,
    };
}

export function employmentStatusTone(status: string): string {
    switch (status) {
        case "active":
            return "border-emerald-400/20 bg-emerald-400/10 text-emerald-200";
        case "inactive":
            return "border-slate-400/20 bg-slate-400/10 text-slate-200";
        case "probation":
            return "border-amber-400/20 bg-amber-400/10 text-amber-200";
        case "resigned":
            return "border-sky-400/20 bg-sky-400/10 text-sky-300";
        case "terminated":
            return "border-rose-400/20 bg-rose-400/10 text-rose-200";
        default:
            return "border-white/10 bg-white/5 text-slate-200";
    }
}

export function EmployeeWorkspaceShell({
    title,
    description,
    breadcrumb,
    children,
    contentClassName,
}: {
    title: string;
    description: string;
    breadcrumb: string[];
    children: React.ReactNode;
    contentClassName?: string;
}) {
    return (
        <ManagementWorkspaceShell
            title={title}
            description={description}
            eyebrow="Employee management"
            breadcrumb={breadcrumb}
            contentClassName={contentClassName}
        >
            {children}
        </ManagementWorkspaceShell>
    );
}

export function EmployeeFilters({
    filters,
    departmentOptions,
    sectionOptions,
    onSearchChange,
    onDepartmentChange,
    onSectionChange,
}: {
    filters: EmployeeFilterValues;
    departmentOptions: string[];
    sectionOptions: string[];
    onSearchChange: (value: string) => void;
    onDepartmentChange: (value: string) => void;
    onSectionChange: (value: string) => void;
}) {
    return (
        <div className="grid gap-3 xl:grid-cols-[1.2fr_0.6fr_0.6fr]">
            <div className="relative">
                <Search className="absolute w-4 h-4 -translate-y-1/2 pointer-events-none left-3 top-1/2 text-slate-500" />
                <Input
                    value={filters.search}
                    onChange={(event) => onSearchChange(event.target.value)}
                    placeholder="Search by employee ID or employee name"
                    className="pl-10 text-foreground h-11 rounded-2xl border-white/10 bg-slate-950/50 placeholder:text-slate-500"
                />
            </div>
            <Select
                value={filters.department || undefined}
                onValueChange={(value) =>
                    onDepartmentChange(
                        value === ALL_DEPARTMENTS_VALUE ? "" : value,
                    )
                }
            >
                <SelectTrigger>
                    <SelectValue placeholder="All departments" />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value={ALL_DEPARTMENTS_VALUE}>
                        All departments
                    </SelectItem>
                    {departmentOptions.map((item) => (
                        <SelectItem key={item} value={item}>
                            {item}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
            <Select
                value={filters.section || undefined}
                onValueChange={(value) =>
                    onSectionChange(value === ALL_SECTIONS_VALUE ? "" : value)
                }
            >
                <SelectTrigger>
                    <SelectValue placeholder="All sections" />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value={ALL_SECTIONS_VALUE}>
                        All sections
                    </SelectItem>
                    {sectionOptions.map((item) => (
                        <SelectItem key={item} value={item}>
                            {item}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
    );
}

export function PrimaryCreateButton({
    href,
    label,
}: {
    href: string;
    label: string;
}) {
    return (
        <Link href={href}>
            <Button className="px-5 text-white h-11 rounded-2xl bg-emerald-500 hover:bg-emerald-400">
                <Plus className="w-4 h-4" />
                {label}
            </Button>
        </Link>
    );
}

export { SectionCard };
