// @ts-nocheck
import { router } from "@inertiajs/react";
import { ArrowLeft, LoaderCircle, Save } from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";

import { Button } from "@/Components/ui/button";
import { toast } from "@/lib/toast";
import { Input } from "@/Components/ui/input";
import { invalidateListCache } from "@/lib/list-cache";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/Components/ui/select";
import { ManagementWorkspaceShell } from "@/Pages/HRIS/shared";
import { fetchDepartments } from "@/services/departments";
import { createSection, updateSection } from "@/services/sections";
import type { Department } from "@/types/department";
import type { SectionFormValues } from "@/types/section";

type SectionFormProps = {
    mode: "create" | "edit";
    section: (SectionFormValues & { id?: number }) | null;
};

const emptyForm: SectionFormValues = {
    department_id: "",
    section_code: "",
    section_name: "",
};

export default function SectionFormPage({ mode, section }: SectionFormProps) {
    const isEdit = mode === "edit";
    const [form, setForm] = useState({ ...emptyForm, ...section });
    const [departments, setDepartments] = useState<Department[]>([]);
    const [loadingDepartments, setLoadingDepartments] = useState(true);
    const [errors, setErrors] = useState<Record<string, string[]>>({});
    const [formError, setFormError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        setForm({ ...emptyForm, ...section });
        setErrors({});
        setFormError("");
        setSubmitting(false);
    }, [section, mode]);

    const title = useMemo(
        () => (isEdit ? "Edit Section" : "Create Section"),
        [isEdit],
    );

    useEffect(() => {
        void loadDepartments();
    }, []);

    const loadDepartments = async () => {
        try {
            setLoadingDepartments(true);
            const response = await fetchDepartments({
                search: "",
                page: 1,
                per_page: 200,
            });
            setDepartments(response.data);
        } catch {
            setFormError("Unable to load departments right now.");
        } finally {
            setLoadingDepartments(false);
        }
    };

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setSubmitting(true);
        setErrors({});
        setFormError("");

        try {
            if (isEdit && section?.id) {
                await toast.promise(updateSection(section.id, form), {
                    loading: {
                        title: "Saving section",
                        description: "Updating the section master record.",
                    },
                    success: {
                        title: "Section updated",
                        description: "The section master record was saved.",
                    },
                    error: {
                        title: "Save failed",
                        description: "The section could not be saved.",
                    },
                });
            } else {
                await toast.promise(createSection(form), {
                    loading: {
                        title: "Creating section",
                        description: "Adding the section to employee forms.",
                    },
                    success: {
                        title: "Section created",
                        description: "The section is now available in employee forms.",
                    },
                    error: {
                        title: "Save failed",
                        description: "The section could not be saved.",
                    },
                });
            }

            invalidateListCache("sections");
            router.visit("/hris/sections");
        } catch (submitError: any) {
            if (submitError?.response?.status === 422) {
                setErrors(submitError.response.data.errors || {});
                toast.error("Validation failed", {
                    description: "Please review the section fields.",
                });
            } else {
                setFormError("Unable to save the section right now.");
            }
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <ManagementWorkspaceShell
            title={title}
            description="Maintain section master data and keep each section attached to a department."
            eyebrow="Section management"
            breadcrumb={["HRIS", "Sections", isEdit ? "Edit" : "Create"]}
            contentClassName="py-4 md:py-6"
        >
            <form
                onSubmit={submit}
                className="flex min-h-[calc(100vh-10rem)] flex-1 flex-col overflow-hidden rounded-[2rem] border border-white/10 bg-white/5 shadow-2xl backdrop-blur-xl"
            >
                <div className="z-20 px-5 py-4 border-b  top-16 border-white/10 bg-slate-950/80 backdrop-blur-xl md:px-6">
                    <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                        <div>
                            <h2 className="text-xl font-semibold text-white">
                                {title}
                            </h2>
                            <p className="mt-1 text-sm text-slate-400">
                                Choose a department first, then provide the
                                section code and name.
                            </p>
                        </div>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => router.visit("/hris/sections")}
                            className="h-11 rounded-2xl border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 hover:text-white"
                        >
                            <ArrowLeft className="w-4 h-4" />
                            Back to list
                        </Button>
                    </div>
                </div>

                <div className="flex-1 px-5 py-5 overflow-y-auto app-scrollbar md:px-6 md:py-6">
                    {formError ? (
                        <div className="px-4 py-3 mb-5 text-sm border rounded-2xl border-rose-400/20 bg-rose-400/10 text-rose-200">
                            {formError}
                        </div>
                    ) : null}
                    <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
                        <section className="p-5 border rounded-3xl border-white/10 bg-slate-950/40">
                            <p className="text-sm font-medium uppercase tracking-[0.24em] text-sky-300">
                                Section details
                            </p>
                            <div className="grid gap-4 mt-5 md:grid-cols-2">
                                <Field
                                    label="Department"
                                    required
                                    error={errors.department_id?.[0]}
                                >
                                    <Select
                                        value={form.department_id || undefined}
                                        onValueChange={(value) =>
                                            setForm((current) => ({
                                                ...current,
                                                department_id: value,
                                            }))
                                        }
                                    >
                                        <SelectTrigger>
                                            <SelectValue
                                                placeholder={
                                                    loadingDepartments
                                                        ? "Loading departments..."
                                                        : "Select department"
                                                }
                                            />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {departments.map((department) => (
                                                <SelectItem
                                                    key={department.id}
                                                    value={String(
                                                        department.id,
                                                    )}
                                                >
                                                    {department.department_name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </Field>
                                <Field
                                    label="Section Code"
                                    required
                                    error={errors.section_code?.[0]}
                                >
                                    <Input
                                        value={form.section_code}
                                        onChange={(event) =>
                                            setForm((current) => ({
                                                ...current,
                                                section_code:
                                                    event.target.value,
                                            }))
                                        }
                                        className="text-white h-11 rounded-2xl border-white/10 bg-white/5"
                                    />
                                </Field>
                                <Field
                                    label="Section Name"
                                    required
                                    error={errors.section_name?.[0]}
                                >
                                    <Input
                                        value={form.section_name}
                                        onChange={(event) =>
                                            setForm((current) => ({
                                                ...current,
                                                section_name:
                                                    event.target.value,
                                            }))
                                        }
                                        className="text-white h-11 rounded-2xl border-white/10 bg-white/5"
                                    />
                                </Field>
                            </div>
                        </section>
                        <section className="p-5 border rounded-3xl border-white/10 bg-sky-500/10">
                            <p className="text-sm font-medium uppercase tracking-[0.24em] text-sky-300">
                                Usage notes
                            </p>
                            <ul className="mt-4 space-y-3 text-sm text-slate-300">
                                <li>
                                    Every section belongs to exactly one
                                    department.
                                </li>
                                <li>
                                    Section names feed the employee section
                                    selector.
                                </li>
                                <li>
                                    Keep section codes stable for imports and
                                    reports.
                                </li>
                            </ul>
                        </section>
                    </div>
                </div>

                <div className="sticky bottom-0 z-20 px-5 py-4 border-t border-white/10 bg-slate-950/85 backdrop-blur-xl md:px-6">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-sm text-slate-400">
                            Review the master record, then save the section.
                        </p>
                        <div className="flex items-center gap-3">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => router.visit("/hris/sections")}
                                className="h-11 rounded-2xl border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 hover:text-white"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                disabled={submitting}
                                className="px-6 h-11 rounded-2xl bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                            >
                                {submitting ? (
                                    <LoaderCircle className="w-4 h-4 animate-spin" />
                                ) : (
                                    <Save className="w-4 h-4" />
                                )}
                                {submitting
                                    ? "Saving..."
                                    : isEdit
                                      ? "Save Changes"
                                      : "Create Section"}
                            </Button>
                        </div>
                    </div>
                </div>
            </form>
        </ManagementWorkspaceShell>
    );
}

function Field({
    label,
    required,
    error,
    children,
}: {
    label: string;
    required?: boolean;
    error?: string;
    children: React.ReactNode;
}) {
    return (
        <label className="grid gap-2 text-sm text-slate-300">
            <span className="font-medium text-slate-200">
                {label}
                {required ? (
                    <span className="ml-1 text-rose-300">*</span>
                ) : null}
            </span>
            {children}
            {error ? (
                <span className="text-xs text-rose-300">{error}</span>
            ) : null}
        </label>
    );
}
