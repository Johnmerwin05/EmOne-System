// @ts-nocheck
import * as React from "react";
import {
    Bot,
    DollarSign,
    GalleryVerticalEnd,
    PieChart,
    Settings2,
    Shield,
    SquareTerminal,
    Trash2,
    User,
    UserLock,
    UserPlus,
} from "lucide-react";

import { NavMain } from "@/Components/nav-main";
import { NavMaintenances } from "@/Components/nav-projects";
import { NavUser } from "@/Components/nav-user";
import { TeamSwitcher } from "@/Components/team-switcher";
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarRail,
} from "@/Components/ui/sidebar";

const data = {
    user: {
        name: "EmOne Admin",
        email: "admin@emone.system",
        avatar: null,
    },
    teams: [
        {
            name: "EmOne Sys.",
            logo: GalleryVerticalEnd,
            plan: "Enterprise Suite",
        },
    ],
    navMain: [
        {
            title: "Portal",
            url: "/portal",
            icon: SquareTerminal,
            isActive: true,
            items: [
                { title: "Dashboard", url: "/" },
                { title: "DTR", url: "/dtr" },
                { title: "Payslips", url: "/payslips" },
                { title: "Leave Requests", url: "/leaves" },
                { title: "Overtime Requests", url: "/overtime" },
                { title: "Profile", url: "/profile" },
            ],
        },
        {
            title: "HRIS",
            url: "/hris",
            icon: Bot,
            items: [
                { title: "Employees", url: "/hris/employees" },
                { title: "Attendance", url: "/hris/attendance" },
                { title: "SL & VL", url: "/hris/leaves" },
                { title: "Departments", url: "/hris/departments" },
                { title: "Sections", url: "/hris/sections" },
                { title: "Positions", url: "/hris/positions" },
            ],
        },
        {
            title: "Payroll",
            url: "/payroll",
            icon: DollarSign,
            items: [
                { title: "Payroll Run", url: "/payroll/run" },
                { title: "Overtime", url: "/payroll/overtime" },
                {
                    title: "Deductions",
                    url: "/payroll/deductions",
                },
                {
                    title: "Benefits",
                    url: "/payroll/benefits",
                },
                { title: "Payslips", url: "/payroll/payslips" },
            ],
        },
        {
            title: "Onboarding",
            url: "/onboarding",
            icon: UserPlus,
            items: [
                { title: "Resignations", url: "/offboarding/resignations" },
                { title: "Clearance", url: "/offboarding/clearance" },
                { title: "Asset Return", url: "/offboarding/assets" },
                { title: "Final Pay", url: "/offboarding/final-pay" },
                { title: "Exit Interview", url: "/offboarding/exit-interview" },
            ],
        },
        {
            title: "Offboarding",
            url: "/offboarding",
            icon: Trash2,
            items: [
                { title: "Resignations", url: "/offboarding/resignations" },
                { title: "Clearance", url: "/offboarding/clearance" },
                { title: "Asset Return", url: "/offboarding/assets" },
                { title: "Final Pay", url: "/offboarding/final-pay" },
                { title: "Exit Interview", url: "/offboarding/exit-interview" },
            ],
        },
        {
            title: "Reports",
            url: "/reports",
            icon: PieChart,
            items: [
                { title: "Attendance Reports", url: "/reports/attendance" },
                { title: "Payroll Reports", url: "/reports/payroll" },
                { title: "Leave Reports", url: "/reports/leaves" },
                { title: "Recruitment Reports", url: "/reports/recruitment" },
            ],
        },
    ],
    maintenances: [
        {
            name: "User Management",
            url: "/maintenance/users",
            icon: User,
        },
        {
            name: "Roles Management",
            url: "/maintenance/roles",
            icon: UserLock,
        },
        {
            name: "Audit Logs",
            url: "/maintenance/audit-logs",
            icon: Shield,
        },
        {
            name: "System Settings",
            url: "/maintenance/settings",
            icon: Settings2,
        },
    ],
};

export function AppSidebar({ ...props }) {
    return (
        <Sidebar
            collapsible="icon"
            className="relative overflow-hidden text-white border-r group/sidebar border-white/10 bg-slate-950/70 backdrop-blur-xl"
            {...props}
        >
            <div className="absolute inset-0 app-theme-shell">
                <div className="app-theme-glow" />
                <div className="app-theme-grid" />
            </div>

            <div className="absolute inset-0 bg-slate-950/60" />

            <div className="relative z-10 flex flex-col h-full">
                <SidebarHeader className="px-3 py-4">
                    <div className="rounded-3xl  shadow-[0_12px_40px_rgba(0,0,0,0.25)] backdrop-blur-xl">
                        <TeamSwitcher teams={data.teams} />
                    </div>
                </SidebarHeader>

                <SidebarContent className="gap-6 px-3 py-4">
                    <div className="rounded-3xl bg-white/[0.05] group-data-[collapsible=icon]:bg-transparent p-2 group-data-[collapsible=icon]:p-0 shadow-[0_12px_40px_rgba(0,0,0,0.22)] backdrop-blur-xl">
                        <NavMain items={data.navMain} />
                    </div>

                    <div className="rounded-3xl bg-white/[0.05] group-data-[collapsible=icon]:bg-transparent p-2 group-data-[collapsible=icon]:p-0 shadow-[0_12px_40px_rgba(0,0,0,0.22)] backdrop-blur-xl">
                        <NavMaintenances maintenances={data.maintenances} />
                    </div>
                </SidebarContent>

                <SidebarFooter className="py-5">
                    <div className="rounded-3xl  shadow-[0_12px_40px_rgba(0,0,0,0.22)] backdrop-blur-xl">
                        <NavUser user={data.user} />
                    </div>
                </SidebarFooter>
            </div>

            <SidebarRail />
        </Sidebar>
    );
}
