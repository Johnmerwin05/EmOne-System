// @ts-nocheck
import { router } from "@inertiajs/react";
import { ArrowLeft, LoaderCircle, Save } from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";

import { Button } from "@/Components/ui/button";
import { Input } from "@/Components/ui/input";
import { invalidateListCache } from "@/lib/list-cache";
import { toast } from "@/lib/toast";
import { ManagementWorkspaceShell } from "@/Pages/HRIS/shared";
import { createRole, updateRole } from "@/services/roles";
import type { RoleFormValues } from "@/types/role";

type RoleFormProps = {
    mode: "create" | "edit";
    role: (RoleFormValues & { id?: number }) | null;
};

const emptyForm: RoleFormValues = {
    name: "",
};

export default function RoleFormPage({ mode, role }: RoleFormProps) {
    const isEdit = mode === "edit";
    const [form, setForm] = useState({ ...emptyForm, ...role });
    const [errors, setErrors] = useState<Record<string, string[]>>({});
    const [formError, setFormError] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const title = useMemo(() => (isEdit ? "Edit Role" : "Create Role"), [isEdit]);

    useEffect(() => {
        setForm({ ...emptyForm, ...role });
        setErrors({});
        setFormError("");
        setSubmitting(false);
    }, [role, mode]);

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setSubmitting(true);
        setErrors({});
        setFormError("");

        try {
            if (isEdit && role?.id) {
                await toast.promise(updateRole(role.id, form), {
                    loading: {
                        title: "Saving role",
                        description: "Updating the role record.",
                    },
                    success: {
                        title: "Role updated",
                        description: "The role record was saved.",
                    },
                    error: {
                        title: "Save failed",
                        description: "The role could not be saved.",
                    },
                });
            } else {
                await toast.promise(createRole(form), {
                    loading: {
                        title: "Creating role",
                        description: "Adding the role to the access model.",
                    },
                    success: {
                        title: "Role created",
                        description: "The role is now available for user assignment.",
                    },
                    error: {
                        title: "Save failed",
                        description: "The role could not be saved.",
                    },
                });
            }

            invalidateListCache("roles");
            router.visit("/maintenance/roles");
        } catch (submitError: any) {
            if (submitError?.response?.status === 422) {
                setErrors(submitError.response.data.errors || {});
                toast.error("Validation failed", { description: "Please review the role fields." });
            } else {
                setFormError("Unable to save the role right now.");
            }
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <ManagementWorkspaceShell title={title} description="Maintain system roles on a dedicated page with the same workspace structure used across the rest of the application." eyebrow="System management" breadcrumb={["System", "Roles", isEdit ? "Edit" : "Create"]} contentClassName="py-4 md:py-6">
            <form onSubmit={submit} className="flex min-h-[calc(100vh-10rem)] flex-1 flex-col overflow-hidden rounded-[2rem] border border-white/10 bg-white/5 shadow-2xl backdrop-blur-xl">
                <div className="border-b border-white/10 bg-slate-950/80 px-5 py-4 backdrop-blur-xl md:px-6"><div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between"><div><h2 className="text-xl font-semibold text-white">{title}</h2><p className="mt-1 text-sm text-slate-400">Define the role name used in access assignment and authorization.</p></div><Button type="button" variant="outline" onClick={() => router.visit('/maintenance/roles')} className="h-11 rounded-2xl border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 hover:text-white"><ArrowLeft className="h-4 w-4" />Back to list</Button></div></div>
                <div className="app-scrollbar flex-1 overflow-y-auto px-5 py-5 md:px-6 md:py-6">{formError ? <div className="mb-5 rounded-2xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-200">{formError}</div> : null}<div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]"><section className="rounded-3xl border border-white/10 bg-slate-950/40 p-5"><p className="text-sm font-medium uppercase tracking-[0.24em] text-sky-300">Role details</p><div className="mt-5 grid gap-4"><Field label="Role Name" required error={errors.name?.[0]}><Input value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} className="h-11 rounded-2xl border-white/10 bg-white/5 text-white" /></Field></div></section><section className="rounded-3xl border border-white/10 bg-sky-500/10 p-5"><p className="text-sm font-medium uppercase tracking-[0.24em] text-sky-300">Usage notes</p><ul className="mt-4 space-y-3 text-sm text-slate-300"><li>Roles control which system permissions a user receives.</li><li>Assign roles from employee account creation or user management.</li><li>Do not delete roles that are actively assigned to users.</li></ul></section></div></div>
                <div className="sticky bottom-0 z-20 border-t border-white/10 bg-slate-950/85 px-5 py-4 backdrop-blur-xl md:px-6"><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><p className="text-sm text-slate-400">Review the role name, then save the record.</p><div className="flex items-center gap-3"><Button type="button" variant="outline" onClick={() => router.visit('/maintenance/roles')} className="h-11 rounded-2xl border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 hover:text-white">Cancel</Button><Button type="submit" disabled={submitting} className="h-11 rounded-2xl bg-emerald-500 px-6 text-slate-950 hover:bg-emerald-400">{submitting ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{submitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Role'}</Button></div></div></div>
            </form>
        </ManagementWorkspaceShell>
    );
}

function Field({ label, required, error, children }: { label: string; required?: boolean; error?: string; children: React.ReactNode; }) {
    return <label className="grid gap-2 text-sm text-slate-300"><span className="font-medium text-slate-200">{label}{required ? <span className="ml-1 text-rose-300">*</span> : null}</span>{children}{error ? <span className="text-xs text-rose-300">{error}</span> : null}</label>;
}
