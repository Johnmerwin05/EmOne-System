// @ts-nocheck
import { router } from "@inertiajs/react";
import { ArrowLeft, LoaderCircle, Save } from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";

import { Button } from "@/Components/ui/button";
import { toast } from "@/lib/toast";
import { Input } from "@/Components/ui/input";
import { invalidateListCache } from "@/lib/list-cache";
import { createDepartment, updateDepartment } from "@/services/departments";
import type { DepartmentFormValues } from "@/types/department";
import { ManagementWorkspaceShell } from "@/Pages/HRIS/shared";

type DepartmentFormProps = {
    mode: "create" | "edit";
    department: (DepartmentFormValues & { id?: number }) | null;
};

const emptyForm: DepartmentFormValues = {
    department_code: "",
    department_name: "",
};

export default function DepartmentFormPage({
    mode,
    department,
}: DepartmentFormProps) {
    const isEdit = mode === "edit";
    const [form, setForm] = useState({ ...emptyForm, ...department });
    const [errors, setErrors] = useState<Record<string, string[]>>({});
    const [formError, setFormError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        setForm({ ...emptyForm, ...department });
        setErrors({});
        setFormError("");
        setSubmitting(false);
    }, [department, mode]);

    const title = useMemo(
        () => (isEdit ? "Edit Department" : "Create Department"),
        [isEdit],
    );

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setSubmitting(true);
        setErrors({});
        setFormError("");

        try {
            if (isEdit && department?.id) {
                await toast.promise(updateDepartment(department.id, form), {
                    loading: {
                        title: "Saving department",
                        description: "Updating the department master record.",
                    },
                    success: {
                        title: "Department updated",
                        description: "The department master record was saved.",
                    },
                    error: {
                        title: "Save failed",
                        description: "The department could not be saved.",
                    },
                });
            } else {
                await toast.promise(createDepartment(form), {
                    loading: {
                        title: "Creating department",
                        description: "Adding the department to system selectors.",
                    },
                    success: {
                        title: "Department created",
                        description: "The department is now available in selectors.",
                    },
                    error: {
                        title: "Save failed",
                        description: "The department could not be saved.",
                    },
                });
            }

            invalidateListCache("departments");
            router.visit("/hris/departments");
        } catch (submitError: any) {
            if (submitError?.response?.status === 422) {
                setErrors(submitError.response.data.errors || {});
                toast.error("Validation failed", {
                    description: "Please review the department fields.",
                });
            } else {
                setFormError("Unable to save the department right now.");
            }
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <ManagementWorkspaceShell
            title={title}
            description="Maintain department master data on a dedicated page with sticky actions and the same HRIS workspace structure."
            eyebrow="Department management"
            breadcrumb={["HRIS", "Departments", isEdit ? "Edit" : "Create"]}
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
                                Define the code and name used across employee
                                and section workflows.
                            </p>
                        </div>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => router.visit("/hris/departments")}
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
                            <p className="text-sm font-medium uppercase tracking-[0.24em] text-emerald-300">
                                Department details
                            </p>
                            <div className="grid gap-4 mt-5 md:grid-cols-2">
                                <Field
                                    label="Department Code"
                                    required
                                    error={errors.department_code?.[0]}
                                >
                                    <Input
                                        value={form.department_code}
                                        onChange={(event) =>
                                            setForm((current) => ({
                                                ...current,
                                                department_code:
                                                    event.target.value,
                                            }))
                                        }
                                        className="text-white h-11 rounded-2xl border-white/10 bg-white/5"
                                    />
                                </Field>
                                <Field
                                    label="Department Name"
                                    required
                                    error={errors.department_name?.[0]}
                                >
                                    <Input
                                        value={form.department_name}
                                        onChange={(event) =>
                                            setForm((current) => ({
                                                ...current,
                                                department_name:
                                                    event.target.value,
                                            }))
                                        }
                                        className="text-white h-11 rounded-2xl border-white/10 bg-white/5"
                                    />
                                </Field>
                            </div>
                        </section>
                        <section className="p-5 border rounded-3xl border-white/10 bg-emerald-500/10">
                            <p className="text-sm font-medium uppercase tracking-[0.24em] text-emerald-300">
                                Usage notes
                            </p>
                            <ul className="mt-4 space-y-3 text-sm text-slate-300">
                                <li>
                                    Department names feed the employee
                                    department selector.
                                </li>
                                <li>
                                    Sections depend on the selected department.
                                </li>
                                <li>
                                    Keep codes stable for reporting and
                                    integrations.
                                </li>
                            </ul>
                        </section>
                    </div>
                </div>

                <div className="sticky bottom-0 z-20 px-5 py-4 border-t border-white/10 bg-slate-950/85 backdrop-blur-xl md:px-6">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-sm text-slate-400">
                            Review the master record, then save the department.
                        </p>
                        <div className="flex items-center gap-3">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() =>
                                    router.visit("/hris/departments")
                                }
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
                                      : "Create Department"}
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
