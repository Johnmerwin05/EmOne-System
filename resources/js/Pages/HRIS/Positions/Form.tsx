// @ts-nocheck
import { router } from "@inertiajs/react";
import { ArrowLeft, LoaderCircle, Save } from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";

import { Button } from "@/Components/ui/button";
import { Input } from "@/Components/ui/input";
import { invalidateListCache } from "@/lib/list-cache";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/Components/ui/select";
import { toast } from "@/lib/toast";
import { ManagementWorkspaceShell } from "@/Pages/HRIS/shared";
import { fetchDepartments } from "@/services/departments";
import { createPosition, updatePosition } from "@/services/positions";
import { fetchSections } from "@/services/sections";
import type { Department } from "@/types/department";
import type { PositionFormValues } from "@/types/position";
import type { Section } from "@/types/section";

type PositionFormProps = {
    mode: "create" | "edit";
    position: (PositionFormValues & { id?: number }) | null;
};

const emptyForm: PositionFormValues = {
    position_code: "",
    position_name: "",
    department_id: "",
    section_id: "",
};

export default function PositionFormPage({ mode, position }: PositionFormProps) {
    const isEdit = mode === "edit";
    const [form, setForm] = useState({ ...emptyForm, ...position });
    const [departments, setDepartments] = useState<Department[]>([]);
    const [sections, setSections] = useState<Section[]>([]);
    const [loadingDepartments, setLoadingDepartments] = useState(true);
    const [loadingSections, setLoadingSections] = useState(false);
    const [errors, setErrors] = useState<Record<string, string[]>>({});
    const [formError, setFormError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const title = useMemo(() => (isEdit ? "Edit Position" : "Create Position"), [isEdit]);

    useEffect(() => {
        setForm({ ...emptyForm, ...position });
        setErrors({});
        setFormError("");
        setSubmitting(false);
    }, [position, mode]);

    useEffect(() => {
        void loadDepartments();
    }, []);

    useEffect(() => {
        if (!form.department_id) {
            setSections([]);
            return;
        }

        void loadSections(form.department_id);
    }, [form.department_id]);

    const loadDepartments = async () => {
        try {
            setLoadingDepartments(true);
            const response = await fetchDepartments({ search: '', page: 1, per_page: 200 });
            setDepartments(response.data);
        } catch {
            setFormError('Unable to load departments right now.');
        } finally {
            setLoadingDepartments(false);
        }
    };

    const loadSections = async (departmentId: string) => {
        try {
            setLoadingSections(true);
            const response = await fetchSections({ search: '', department_id: departmentId, page: 1, per_page: 200 });
            setSections(response.data);
        } catch {
            setFormError((current) => current || 'Unable to load sections right now.');
        } finally {
            setLoadingSections(false);
        }
    };

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setSubmitting(true);
        setErrors({});
        setFormError('');

        try {
            if (isEdit && position?.id) {
                await toast.promise(updatePosition(position.id, form), {
                    loading: {
                        title: "Saving position",
                        description: "Updating the position master record.",
                    },
                    success: {
                        title: "Position updated",
                        description: "The position master record was saved.",
                    },
                    error: {
                        title: "Save failed",
                        description: "The position could not be saved.",
                    },
                });
            } else {
                await toast.promise(createPosition(form), {
                    loading: {
                        title: "Creating position",
                        description: "Adding the position to employee forms.",
                    },
                    success: {
                        title: "Position created",
                        description: "The position is now available in employee forms.",
                    },
                    error: {
                        title: "Save failed",
                        description: "The position could not be saved.",
                    },
                });
            }

            invalidateListCache("positions");
            router.visit('/hris/positions');
        } catch (submitError: any) {
            if (submitError?.response?.status === 422) {
                setErrors(submitError.response.data.errors || {});
                toast.error('Validation failed', { description: 'Please review the position fields.' });
            } else {
                setFormError('Unable to save the position right now.');
            }
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <ManagementWorkspaceShell title={title} description="Maintain position master data with department and section alignment." eyebrow="Position management" breadcrumb={["HRIS", "Positions", isEdit ? "Edit" : "Create"]} contentClassName="py-4 md:py-6">
            <form onSubmit={submit} className="flex min-h-[calc(100vh-10rem)] flex-1 flex-col overflow-hidden rounded-[2rem] border border-white/10 bg-white/5 shadow-2xl backdrop-blur-xl">
                <div className="border-b border-white/10 bg-slate-950/80 px-5 py-4 backdrop-blur-xl md:px-6"><div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between"><div><h2 className="text-xl font-semibold text-white">{title}</h2><p className="mt-1 text-sm text-slate-400">Choose department and section first, then define the position code and name.</p></div><Button type="button" variant="outline" onClick={() => router.visit('/hris/positions')} className="h-11 rounded-2xl border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 hover:text-white"><ArrowLeft className="h-4 w-4" />Back to list</Button></div></div>
                <div className="app-scrollbar flex-1 overflow-y-auto px-5 py-5 md:px-6 md:py-6">{formError ? <div className="mb-5 rounded-2xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-200">{formError}</div> : null}<div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]"><section className="rounded-3xl border border-white/10 bg-slate-950/40 p-5"><p className="text-sm font-medium uppercase tracking-[0.24em] text-violet-300">Position details</p><div className="mt-5 grid gap-4 md:grid-cols-2"><Field label="Department" required error={errors.department_id?.[0]}><Select value={form.department_id || undefined} onValueChange={(value) => setForm((current) => ({ ...current, department_id: value, section_id: '' }))}><SelectTrigger><SelectValue placeholder={loadingDepartments ? 'Loading departments...' : 'Select department'} /></SelectTrigger><SelectContent>{departments.map((department) => <SelectItem key={department.id} value={String(department.id)}>{department.department_name}</SelectItem>)}</SelectContent></Select></Field><Field label="Section" required error={errors.section_id?.[0]}><Select value={form.section_id || undefined} onValueChange={(value) => setForm((current) => ({ ...current, section_id: value }))} disabled={!form.department_id || loadingSections}><SelectTrigger><SelectValue placeholder={!form.department_id ? 'Select department first' : loadingSections ? 'Loading sections...' : 'Select section'} /></SelectTrigger><SelectContent>{sections.map((section) => <SelectItem key={section.id} value={String(section.id)}>{section.section_name}</SelectItem>)}</SelectContent></Select></Field><Field label="Position Code" required error={errors.position_code?.[0]}><Input value={form.position_code} onChange={(event) => setForm((current) => ({ ...current, position_code: event.target.value }))} className="h-11 rounded-2xl border-white/10 bg-white/5 text-white" /></Field><Field label="Position Name" required error={errors.position_name?.[0]}><Input value={form.position_name} onChange={(event) => setForm((current) => ({ ...current, position_name: event.target.value }))} className="h-11 rounded-2xl border-white/10 bg-white/5 text-white" /></Field></div></section><section className="rounded-3xl border border-white/10 bg-violet-500/10 p-5"><p className="text-sm font-medium uppercase tracking-[0.24em] text-violet-300">Usage notes</p><ul className="mt-4 space-y-3 text-sm text-slate-300"><li>Every position belongs to one department and one section.</li><li>Employee position options follow the selected department and section.</li><li>Keep codes stable for reporting and imports.</li></ul></section></div></div>
                <div className="sticky bottom-0 z-20 border-t border-white/10 bg-slate-950/85 px-5 py-4 backdrop-blur-xl md:px-6"><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><p className="text-sm text-slate-400">Review the master record, then save the position.</p><div className="flex items-center gap-3"><Button type="button" variant="outline" onClick={() => router.visit('/hris/positions')} className="h-11 rounded-2xl border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 hover:text-white">Cancel</Button><Button type="submit" disabled={submitting} className="h-11 rounded-2xl bg-emerald-500 px-6 text-slate-950 hover:bg-emerald-400">{submitting ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{submitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Position'}</Button></div></div></div>
            </form>
        </ManagementWorkspaceShell>
    );
}

function Field({ label, required, error, children }: { label: string; required?: boolean; error?: string; children: React.ReactNode; }) {
    return <label className="grid gap-2 text-sm text-slate-300"><span className="font-medium text-slate-200">{label}{required ? <span className="ml-1 text-rose-300">*</span> : null}</span>{children}{error ? <span className="text-xs text-rose-300">{error}</span> : null}</label>;
}
