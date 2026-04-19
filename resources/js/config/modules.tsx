import type { LucideIcon } from "lucide-react";
import {
    Activity,
    BarChart3,
    BriefcaseBusiness,
    Building2,
    CalendarDays,
    Clock3,
    ClipboardCheck,
    ClipboardList,
    DollarSign,
    FileClock,
    FileSpreadsheet,
    GalleryVerticalEnd,
    HandCoins,
    Landmark,
    LayoutDashboard,
    Layers3,
    Receipt,
    Settings2,
    Shield,
    UserCog,
    UserPlus,
    Users,
} from "lucide-react";

export const MODULE_STORAGE_KEY = "emone.active-module";

export type ModuleId =
    | "portal"
    | "hris"
    | "attendance-management"
    | "payroll"
    | "onboarding"
    | "offboarding"
    | "reports"
    | "system-settings";

export type ModuleNavItem = {
    label: string;
    href: string;
    icon: LucideIcon;
    description?: string;
};

export type ModuleConfig = {
    id: ModuleId;
    label: string;
    description: string;
    icon: LucideIcon;
    defaultRoute: string;
    matches: string[];
    navigation: ModuleNavItem[];
};

export const moduleConfigs: ModuleConfig[] = [
    {
        id: "portal",
        label: "Portal",
        description:
            "Employee self-service tools, daily time records, requests, and profile access.",
        icon: LayoutDashboard,
        defaultRoute: "/portal",
        matches: ["/portal", "/profile"],
        navigation: [
            { label: "Dashboard", href: "/portal", icon: LayoutDashboard },
            { label: "Attendance", href: "/portal/attendance", icon: Clock3 },
            { label: "DTR", href: "/portal/dtr", icon: FileSpreadsheet },
            { label: "Schedule", href: "/portal/schedule", icon: CalendarDays },
            { label: "Payslips", href: "/portal/payslips", icon: Receipt },
            {
                label: "Leave Requests",
                href: "/portal/leave-request",
                icon: CalendarDays,
            },
            {
                label: "Approvals",
                href: "/portal/approvals",
                icon: ClipboardCheck,
            },
            {
                label: "Overtime Requests",
                href: "/portal/overtime",
                icon: Activity,
            },
        ],
    },
    {
        id: "hris",
        label: "HRIS",
        description:
            "Core employee, attendance, leave, and organization master data management.",
        icon: Users,
        defaultRoute: "/hris/employees",
        matches: ["/hris"],
        navigation: [
            { label: "Employees", href: "/hris/employees", icon: Users },
            { label: "Calendar", href: "/hris/calendar", icon: CalendarDays },
            { label: "Leave Types", href: "/hris/leaves", icon: CalendarDays },
            {
                label: "Departments",
                href: "/hris/departments",
                icon: Building2,
            },
            { label: "Sections", href: "/hris/sections", icon: Layers3 },
            {
                label: "Positions",
                href: "/hris/positions",
                icon: BriefcaseBusiness,
            },
        ],
    },
    {
        id: "attendance-management",
        label: "Attendance Management",
        description:
            "Dedicated attendance operations workspace for DTR generation, employee attendance logs, and realtime delivery.",
        icon: Clock3,
        defaultRoute: "/attendance-management",
        matches: ["/attendance-management"],
        navigation: [
            {
                label: "Dashboard",
                href: "/attendance-management",
                icon: Clock3,
            },
            {
                label: "Schedules",
                href: "/attendance-management/schedules",
                icon: ClipboardList,
            },
            {
                label: "Attendance Logs",
                href: "/attendance-management/logs",
                icon: ClipboardList,
            },
        ],
    },
    {
        id: "payroll",
        label: "Payroll",
        description:
            "Payroll cycles, adjustments, benefits, deductions, and payslip operations.",
        icon: DollarSign,
        defaultRoute: "/payroll/run",
        matches: ["/payroll"],
        navigation: [
            { label: "Payroll Run", href: "/payroll/run", icon: DollarSign },
            { label: "Overtime", href: "/payroll/overtime", icon: Clock3 },
            {
                label: "Deductions",
                href: "/payroll/deductions",
                icon: Landmark,
            },
            { label: "Benefits", href: "/payroll/benefits", icon: Shield },
            { label: "Payslips", href: "/payroll/payslips", icon: Receipt },
        ],
    },
    {
        id: "onboarding",
        label: "Onboarding",
        description:
            "Candidate intake, pre-employment requirements, orientation, and provisioning.",
        icon: UserPlus,
        defaultRoute: "/onboarding",
        matches: ["/onboarding"],
        navigation: [
            { label: "Overview", href: "/onboarding", icon: UserPlus },
            {
                label: "Candidates",
                href: "/onboarding/candidates",
                icon: Users,
            },
            {
                label: "Requirements",
                href: "/onboarding/requirements",
                icon: ClipboardCheck,
            },
            {
                label: "Orientation",
                href: "/onboarding/orientation",
                icon: GalleryVerticalEnd,
            },
            {
                label: "Provisioning",
                href: "/onboarding/provisioning",
                icon: BriefcaseBusiness,
            },
        ],
    },
    {
        id: "offboarding",
        label: "Offboarding",
        description:
            "Resignations, clearance, asset return, final pay, and exit interview tracking.",
        icon: ClipboardList,
        defaultRoute: "/offboarding/resignations",
        matches: ["/offboarding"],
        navigation: [
            {
                label: "Resignations",
                href: "/offboarding/resignations",
                icon: ClipboardList,
            },
            {
                label: "Clearance",
                href: "/offboarding/clearance",
                icon: ClipboardCheck,
            },
            {
                label: "Asset Return",
                href: "/offboarding/assets",
                icon: BriefcaseBusiness,
            },
            {
                label: "Final Pay",
                href: "/offboarding/final-pay",
                icon: HandCoins,
            },
            {
                label: "Exit Interview",
                href: "/offboarding/exit-interview",
                icon: FileClock,
            },
        ],
    },
    {
        id: "reports",
        label: "Reports",
        description:
            "Operational reporting across attendance, payroll, leave, and recruitment.",
        icon: BarChart3,
        defaultRoute: "/reports/attendance",
        matches: ["/reports"],
        navigation: [
            {
                label: "Attendance Reports",
                href: "/reports/attendance",
                icon: Clock3,
            },
            {
                label: "Payroll Reports",
                href: "/reports/payroll",
                icon: DollarSign,
            },
            {
                label: "Leave Reports",
                href: "/reports/leaves",
                icon: CalendarDays,
            },
            {
                label: "Recruitment Reports",
                href: "/reports/recruitment",
                icon: FileSpreadsheet,
            },
        ],
    },
    {
        id: "system-settings",
        label: "System Settings",
        description:
            "Administrative controls for users, roles, audits, and platform configuration.",
        icon: Settings2,
        defaultRoute: "/maintenance/settings",
        matches: ["/maintenance"],
        navigation: [
            {
                label: "System Settings",
                href: "/maintenance/settings",
                icon: Settings2,
            },
            {
                label: "User Management",
                href: "/maintenance/users",
                icon: UserCog,
            },
            {
                label: "Roles Management",
                href: "/maintenance/roles",
                icon: Shield,
            },
            {
                label: "Audit Logs",
                href: "/maintenance/audit-logs",
                icon: FileClock,
            },
        ],
    },
];

const moduleConfigMap = new Map(
    moduleConfigs.map((module) => [module.id, module]),
);

export const defaultModuleId: ModuleId = "portal";

export function getModuleConfig(moduleId: ModuleId): ModuleConfig {
    return (
        moduleConfigMap.get(moduleId) ?? moduleConfigMap.get(defaultModuleId)!
    );
}

export function isModuleId(
    value: string | null | undefined,
): value is ModuleId {
    return !!value && moduleConfigMap.has(value as ModuleId);
}

export function getStoredModuleId(): ModuleId | null {
    if (typeof window === "undefined") {
        return null;
    }

    const value = window.localStorage.getItem(MODULE_STORAGE_KEY);

    return isModuleId(value) ? value : null;
}

export function setStoredModuleId(moduleId: ModuleId) {
    if (typeof window === "undefined") {
        return;
    }

    window.localStorage.setItem(MODULE_STORAGE_KEY, moduleId);
}

export function findModuleIdByPath(path: string): ModuleId | null {
    for (const module of moduleConfigs) {
        if (
            module.matches.some(
                (prefix) => path === prefix || path.startsWith(`${prefix}/`),
            )
        ) {
            return module.id;
        }
    }

    return null;
}

export function resolveModuleId(path: string): ModuleId {
    return findModuleIdByPath(path) ?? getStoredModuleId() ?? defaultModuleId;
}
