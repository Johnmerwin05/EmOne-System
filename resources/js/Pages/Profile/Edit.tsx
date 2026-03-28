// @ts-nocheck
import { Head } from "@inertiajs/react";
import {
    BriefcaseBusiness,
    Building2,
    IdCard,
    Mail,
    MapPin,
    ShieldCheck,
    User2,
    Users,
} from "lucide-react";

import { ManagementWorkspaceShell, SectionCard } from "@/Pages/HRIS/shared";

type ProfilePageProps = {
    mustVerifyEmail: boolean;
    status?: string;
    profile: {
        name: string;
        username: string | null;
        email: string;
        roles: string[];
        employee: {
            employee_code: string;
            full_name: string;
            email: string;
            department: string;
            section: string | null;
            position: string;
            employment_status: string;
            phone: string | null;
            hire_date: string | null;
            address: string | null;
            notes: string | null;
        } | null;
    };
};

function statusTone(status?: string | null) {
    switch (status) {
        case "active":
            return "border-emerald-400/20 bg-emerald-400/10 text-emerald-200";
        case "inactive":
            return "border-slate-400/20 bg-slate-400/10 text-slate-200";
        case "probation":
            return "border-amber-400/20 bg-amber-400/10 text-amber-200";
        case "resigned":
            return "border-sky-400/20 bg-sky-400/10 text-sky-200";
        case "terminated":
            return "border-rose-400/20 bg-rose-400/10 text-rose-200";
        default:
            return "border-white/10 bg-white/5 text-slate-200";
    }
}

export default function Edit({ profile }: ProfilePageProps) {
    const employee = profile.employee;

    return (
        <ManagementWorkspaceShell
            title="Profile"
            description="Review the authenticated account and linked employee record using the same workspace styling as the HRIS modules."
            eyebrow="Account profile"
            breadcrumb={["Portal", "Profile"]}
        >
            <Head title="Profile" />

            <section className="grid gap-4 xl:grid-cols-3">
                <SectionCard>
                    <p className="text-sm text-slate-400">Account name</p>
                    <p className="mt-3 text-3xl font-semibold text-foreground">
                        {profile.name}
                    </p>
                    <p className="mt-2 text-sm text-slate-400">
                        @{profile.username || "no-username"}
                    </p>
                </SectionCard>
                <SectionCard>
                    <p className="text-sm text-slate-400">Employee ID</p>
                    <p className="mt-3 text-3xl font-semibold text-foreground">
                        {employee?.employee_code || "Not linked"}
                    </p>
                    <p className="mt-2 text-sm text-slate-400">
                        Linked by account email
                    </p>
                </SectionCard>
                <SectionCard>
                    <div className="flex items-center justify-between gap-4">
                        <div>
                            <p className="text-sm text-slate-400">
                                Employment status
                            </p>
                            <div
                                className={`mt-3 inline-flex rounded-full border px-3 py-1 text-sm font-medium ${statusTone(employee?.employment_status)}`}
                            >
                                {employee?.employment_status ||
                                    "No employee record"}
                            </div>
                        </div>
                        <div className="p-3 border rounded-2xl border-white/10 bg-white/5">
                            <ShieldCheck className="w-5 h-5 text-emerald-300" />
                        </div>
                    </div>
                </SectionCard>
            </section>

            <section className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
                <SectionCard>
                    <div className="flex items-center gap-3">
                        <div className="p-3 border rounded-2xl border-white/10 bg-white/5">
                            <User2 className="w-5 h-5 text-emerald-300" />
                        </div>
                        <div>
                            <h2 className="text-xl font-semibold text-foreground">
                                User account
                            </h2>
                            <p className="text-sm text-slate-400">
                                Authentication and account details for the
                                current session.
                            </p>
                        </div>
                    </div>
                    <div className="grid gap-4 mt-6 md:grid-cols-2">
                        <Info label="Full name" value={profile.name} />
                        <Info
                            label="Username"
                            value={profile.username || "�"}
                        />
                        <Info
                            label="Email"
                            value={profile.email}
                            icon={<Mail className="w-4 h-4 text-slate-400" />}
                        />
                        <Info
                            label="Assigned roles"
                            value={
                                profile.roles.length
                                    ? profile.roles.join(", ")
                                    : "No roles assigned"
                            }
                            icon={<Users className="w-4 h-4 text-slate-400" />}
                        />
                    </div>
                </SectionCard>

                <SectionCard>
                    <div className="flex items-center gap-3">
                        <div className="p-3 border rounded-2xl border-white/10 bg-white/5">
                            <IdCard className="w-5 h-5 text-sky-300" />
                        </div>
                        <div>
                            <h2 className="text-xl font-semibold text-white">
                                Linked employee
                            </h2>
                            <p className="text-sm text-slate-400">
                                The employee record resolved for this
                                authenticated user.
                            </p>
                        </div>
                    </div>
                    <div className="mt-6 space-y-4">
                        <Info
                            label="Employee name"
                            value={employee?.full_name || "No linked employee"}
                        />
                        <Info
                            label="Employee email"
                            value={employee?.email || "�"}
                            icon={<Mail className="w-4 h-4 text-slate-400" />}
                        />
                        <Info label="Phone" value={employee?.phone || "�"} />
                        <Info
                            label="Hire date"
                            value={employee?.hire_date || "�"}
                        />
                    </div>
                </SectionCard>
            </section>

            <section className="grid gap-6 xl:grid-cols-3">
                <SectionCard>
                    <Header
                        icon={<Building2 className="w-5 h-5 text-violet-300" />}
                        title="Department"
                        subtitle="Organizational assignment"
                    />
                    <div className="mt-6 space-y-4">
                        <Info
                            label="Department"
                            value={employee?.department || "�"}
                        />
                        <Info
                            label="Section"
                            value={employee?.section || "�"}
                        />
                        <Info
                            label="Position"
                            value={employee?.position || "�"}
                            icon={
                                <BriefcaseBusiness className="w-4 h-4 text-slate-400" />
                            }
                        />
                    </div>
                </SectionCard>
                <SectionCard>
                    <Header
                        icon={<MapPin className="w-5 h-5 text-amber-300" />}
                        title="Address"
                        subtitle="Employee contact information"
                    />
                    <div className="mt-6 space-y-4">
                        <Info
                            label="Address"
                            value={employee?.address || "No address available"}
                            multiline
                        />
                    </div>
                </SectionCard>
                <SectionCard>
                    <Header
                        icon={
                            <ShieldCheck className="w-5 h-5 text-emerald-300" />
                        }
                        title="Notes"
                        subtitle="Internal employee note"
                    />
                    <div className="mt-6 space-y-4">
                        <Info
                            label="Notes"
                            value={employee?.notes || "No notes available"}
                            multiline
                        />
                    </div>
                </SectionCard>
            </section>
        </ManagementWorkspaceShell>
    );
}

function Header({
    icon,
    title,
    subtitle,
}: {
    icon: React.ReactNode;
    title: string;
    subtitle: string;
}) {
    return (
        <div className="flex items-center gap-3">
            <div className="p-3 border rounded-2xl border-white/10 bg-white/5">
                {icon}
            </div>
            <div>
                <h2 className="text-xl font-semibold text-white">{title}</h2>
                <p className="text-sm text-slate-400">{subtitle}</p>
            </div>
        </div>
    );
}

function Info({
    label,
    value,
    icon,
    multiline = false,
}: {
    label: string;
    value: string;
    icon?: React.ReactNode;
    multiline?: boolean;
}) {
    return (
        <div className="p-4 border rounded-2xl border-white/10 bg-slate-950/40">
            <p className="text-xs uppercase tracking-[0.24em] text-slate-500">
                {label}
            </p>
            <div className="flex items-start gap-2 mt-3 text-sm text-slate-200">
                {icon ? <span className="mt-0.5">{icon}</span> : null}
                <p className={multiline ? "whitespace-pre-wrap leading-6" : ""}>
                    {value}
                </p>
            </div>
        </div>
    );
}
