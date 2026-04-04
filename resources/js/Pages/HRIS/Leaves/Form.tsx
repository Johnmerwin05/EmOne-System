// @ts-nocheck
import { router } from "@inertiajs/react";
import { ArrowLeft, LoaderCircle, Save } from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";

import { Button } from "@/Components/ui/button";
import { Input } from "@/Components/ui/input";
import { invalidateListCache } from "@/lib/list-cache";
import { createLeaveType, updateLeaveType } from "@/services/leave-types";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/Components/ui/select";
import { toast } from "@/lib/toast";
import { ManagementWorkspaceShell } from "@/Pages/HRIS/shared";
import type { LeaveType, LeaveTypeFormValues, LeaveTypePayload } from "@/types/leave-type";

type LeaveTypeFormPageProps = {
    mode: "create" | "edit";
    leaveType: LeaveType | null;
};

const emptyForm: LeaveTypeFormValues = {
    leave_type_code: "",
    leave_type_name: "",
    description: "",
    default_allocation: "",
    allocation_type: "monthly",
    accrual_rate: "",
    yearly_cap: "",
    accrual_start_policy: "immediate",
    reset_cycle: "none",
    carry_over_policy: "none",
};

export default function LeaveTypeFormPage({ mode, leaveType }: LeaveTypeFormPageProps) {
    const isEdit = mode === "edit";
    const [form, setForm] = useState<LeaveTypeFormValues>(() =>
        buildLeaveTypeForm(leaveType),
    );
    const [errors, setErrors] = useState<Record<string, string[]>>({});
    const [formError, setFormError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        setForm(buildLeaveTypeForm(leaveType));
        setErrors({});
        setFormError("");
        setSubmitting(false);
    }, [leaveType, mode]);

    const title = useMemo(
        () => (isEdit ? "Edit Leave Type" : "Create Leave Type"),
        [isEdit],
    );

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setSubmitting(true);
        setErrors({});
        setFormError("");

        const payload: LeaveTypePayload = {
            leave_type_code: form.leave_type_code,
            leave_type_name: form.leave_type_name,
            description: form.description.trim() || null,
            default_allocation: form.default_allocation === "" ? null : Number(form.default_allocation),
            allocation_type: form.allocation_type,
            accrual_rate: form.accrual_rate === "" ? null : Number(form.accrual_rate),
            yearly_cap: form.yearly_cap === "" ? null : Number(form.yearly_cap),
            accrual_start_policy: form.accrual_start_policy,
            reset_cycle: form.reset_cycle,
            carry_over_policy: form.carry_over_policy,
        };

        try {
            await toast.promise(
                isEdit && leaveType
                    ? updateLeaveType(leaveType.id, payload)
                    : createLeaveType(payload),
                {
                loading: {
                    title: isEdit ? "Saving leave type" : "Creating leave type",
                    description: isEdit
                        ? "Updating leave policies and configuration."
                        : "Adding a new leave type.",
                },
                success: {
                    title: isEdit ? "Leave type updated" : "Leave type created",
                    description: isEdit
                        ? "The leave type changes were saved successfully."
                        : "The leave type was created successfully.",
                },
                error: {
                    title: "Save failed",
                    description: isEdit
                        ? "The leave type could not be updated."
                        : "The leave type could not be created.",
                },
            });

            invalidateListCache("leave-types");
            router.visit("/hris/leaves");
        } catch (submitError: any) {
            if (submitError?.response?.status === 422) {
                setErrors(submitError.response.data.errors || {});
                setFormError(
                    submitError.response.data.message ||
                        "Please review the highlighted leave type fields.",
                );
            } else {
                setFormError("Unable to save the leave type right now.");
            }
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <ManagementWorkspaceShell
            title={title}
            description={
                isEdit
                    ? "Configure accrual rules, reset behavior, and policy settings for this leave type."
                    : "Create a new leave type and configure the policy settings that drive employee leave balances."
            }
            eyebrow="Leave type management"
            breadcrumb={["HRIS", "Leave Types", isEdit ? "Edit" : "Create"]}
            contentClassName="py-4 md:py-6"
        >
            <form
                onSubmit={submit}
                className="flex min-h-[calc(100vh-10rem)] flex-1 flex-col overflow-hidden rounded-[2rem] border border-white/10 bg-white/5 shadow-2xl backdrop-blur-xl"
            >
                <div className="border-b border-white/10 bg-slate-950/80 px-5 py-4 backdrop-blur-xl md:px-6">
                    <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                        <div>
                            <h2 className="text-xl font-semibold text-white">{title}</h2>
                            <p className="mt-1 text-sm text-slate-400">
                                {isEdit
                                    ? "Review the leave type details and update the policy engine values below."
                                    : "Enter the leave type details and define the baseline policy engine values below."}
                            </p>
                        </div>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => router.visit("/hris/leaves")}
                            className="h-11 rounded-2xl border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 hover:text-white"
                        >
                            <ArrowLeft className="h-4 w-4" />
                            Back to list
                        </Button>
                    </div>
                </div>

                <div className="app-scrollbar flex-1 overflow-y-auto px-5 py-5 md:px-6 md:py-6">
                    {formError ? (
                        <div className="mb-5 rounded-2xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-200">
                            {formError}
                        </div>
                    ) : null}

                    <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
                        <section className="rounded-3xl border border-white/10 bg-slate-950/40 p-5">
                            <p className="text-sm font-medium uppercase tracking-[0.24em] text-emerald-300">
                                Leave type details
                            </p>
                            <div className="mt-5 grid gap-4 md:grid-cols-2">
                                <Field label="Leave Type Code" required error={errors.leave_type_code?.[0]}>
                                    <Input
                                        value={form.leave_type_code}
                                        onChange={(event) => setForm((current) => ({ ...current, leave_type_code: event.target.value }))}
                                        className="h-11 rounded-2xl border-white/10 bg-white/5 text-white"
                                    />
                                </Field>
                                <Field label="Leave Type Name" required error={errors.leave_type_name?.[0]}>
                                    <Input
                                        value={form.leave_type_name}
                                        onChange={(event) => setForm((current) => ({ ...current, leave_type_name: event.target.value }))}
                                        className="h-11 rounded-2xl border-white/10 bg-white/5 text-white"
                                    />
                                </Field>
                                <Field label="Allocation Type" required error={errors.allocation_type?.[0]}>
                                    <Select
                                        value={form.allocation_type}
                                        onValueChange={(value) => setForm((current) => ({ ...current, allocation_type: value }))}
                                    >
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select allocation type" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="monthly">Monthly</SelectItem>
                                            <SelectItem value="yearly">Yearly</SelectItem>
                                            <SelectItem value="custom">Custom</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </Field>
                                <Field label="Default Allocation" error={errors.default_allocation?.[0]}>
                                    <Input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={form.default_allocation}
                                        onChange={(event) => setForm((current) => ({ ...current, default_allocation: event.target.value }))}
                                        className="h-11 rounded-2xl border-white/10 bg-white/5 text-white"
                                    />
                                </Field>
                                <Field label="Accrual Rate" error={errors.accrual_rate?.[0]}>
                                    <Input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={form.accrual_rate}
                                        onChange={(event) => setForm((current) => ({ ...current, accrual_rate: event.target.value }))}
                                        className="h-11 rounded-2xl border-white/10 bg-white/5 text-white"
                                    />
                                </Field>
                                <Field label="Yearly Cap" error={errors.yearly_cap?.[0]}>
                                    <Input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={form.yearly_cap}
                                        onChange={(event) => setForm((current) => ({ ...current, yearly_cap: event.target.value }))}
                                        className="h-11 rounded-2xl border-white/10 bg-white/5 text-white"
                                    />
                                </Field>
                                <Field label="Accrual Start Policy" required error={errors.accrual_start_policy?.[0]}>
                                    <Select
                                        value={form.accrual_start_policy}
                                        onValueChange={(value) => setForm((current) => ({ ...current, accrual_start_policy: value }))}
                                    >
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select policy" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="immediate">Immediate</SelectItem>
                                            <SelectItem value="after_1_year">After 1 Year</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </Field>
                                <Field label="Reset Cycle" required error={errors.reset_cycle?.[0]}>
                                    <Select
                                        value={form.reset_cycle}
                                        onValueChange={(value) => setForm((current) => ({ ...current, reset_cycle: value }))}
                                    >
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select reset cycle" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="yearly">Yearly</SelectItem>
                                            <SelectItem value="none">None</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </Field>
                                <Field label="Carry Over" required error={errors.carry_over_policy?.[0]}>
                                    <Select
                                        value={form.carry_over_policy}
                                        onValueChange={(value) => setForm((current) => ({ ...current, carry_over_policy: value }))}
                                    >
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select carry over" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="none">None</SelectItem>
                                            <SelectItem value="full">Full</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </Field>
                            </div>
                            <div className="mt-4">
                                <Field label="Description" error={errors.description?.[0]}>
                                    <textarea
                                        value={form.description}
                                        onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                                        rows={7}
                                        className="app-scrollbar min-h-40 w-full rounded-2xl border border-white/10 bg-white/5 px-3 py-3 text-sm text-white outline-none transition focus:border-emerald-400/40 focus:ring-1 focus:ring-emerald-400/40"
                                    />
                                </Field>
                            </div>
                        </section>

                        <section className="grid content-start gap-6">
                            <div className="rounded-3xl border border-white/10 bg-slate-950/40 p-5">
                                <p className="text-sm font-medium uppercase tracking-[0.24em] text-sky-300">
                                    Policy summary
                                </p>
                                <div className="mt-4 space-y-3 text-sm text-slate-300">
                                    <InfoRow label="Allocation Type" value={labelize(form.allocation_type)} />
                                    <InfoRow label="Accrual Rate" value={form.accrual_rate ? `${form.accrual_rate} per month` : "Not set"} />
                                    <InfoRow label="Yearly Cap" value={form.yearly_cap ? `${form.yearly_cap} days` : "Not set"} />
                                    <InfoRow label="Reset Cycle" value={labelize(form.reset_cycle)} />
                                </div>
                            </div>
                            <div className="rounded-3xl border border-white/10 bg-emerald-500/10 p-5">
                                <p className="text-sm font-medium uppercase tracking-[0.24em] text-emerald-300">
                                    Guidance
                                </p>
                                <ul className="mt-4 space-y-3 text-sm text-slate-300">
                                    <li>Use monthly allocation for accrual-based leaves like VL and SL.</li>
                                    <li>Use yearly allocation when a full entitlement is granted at once.</li>
                                    <li>Set carry over to full only when unused balances should survive yearly resets.</li>
                                </ul>
                            </div>
                        </section>
                    </div>
                </div>

                <div className="sticky bottom-0 z-20 border-t border-white/10 bg-slate-950/85 px-5 py-4 backdrop-blur-xl md:px-6">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-sm text-slate-400">
                            {isEdit
                                ? "Save changes to update how employee leave balances are computed for this type."
                                : "Create this leave type to make it available across leave balance and request flows."}
                        </p>
                        <div className="flex items-center gap-3">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => router.visit("/hris/leaves")}
                                className="h-11 rounded-2xl border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 hover:text-white"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                disabled={submitting}
                                className="h-11 rounded-2xl bg-emerald-500 px-6 text-white hover:bg-emerald-400"
                            >
                                {submitting ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                                {isEdit ? "Save Changes" : "Create Leave Type"}
                            </Button>
                        </div>
                    </div>
                </div>
            </form>
        </ManagementWorkspaceShell>
    );
}

function Field({ label, required, error, children }: { label: string; required?: boolean; error?: string; children: React.ReactNode }) {
    return (
        <label className="grid gap-2 text-sm text-slate-300">
            <span className="font-medium text-slate-200">
                {label}
                {required ? <span className="ml-1 text-rose-300">*</span> : null}
            </span>
            {children}
            {error ? <span className="text-xs text-rose-300">{error}</span> : null}
        </label>
    );
}

function InfoRow({ label, value }: { label: string; value: string }) {
    return (
        <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
            <p className="text-xs uppercase tracking-[0.2em] text-slate-500">{label}</p>
            <p className="mt-2 text-sm text-slate-200">{value}</p>
        </div>
    );
}

function labelize(value: string): string {
    return value.replace(/_/g, " ").replace(/\b\w/g, (match) => match.toUpperCase());
}

function buildLeaveTypeForm(leaveType: LeaveType | null): LeaveTypeFormValues {
    if (!leaveType) {
        return { ...emptyForm };
    }

    return {
        ...emptyForm,
        leave_type_code: leaveType.leave_type_code,
        leave_type_name: leaveType.leave_type_name,
        description: leaveType.description || "",
        default_allocation:
            leaveType.default_allocation !== null
                ? String(leaveType.default_allocation)
                : "",
        allocation_type: leaveType.allocation_type,
        accrual_rate:
            leaveType.accrual_rate !== null
                ? String(leaveType.accrual_rate)
                : "",
        yearly_cap:
            leaveType.yearly_cap !== null ? String(leaveType.yearly_cap) : "",
        accrual_start_policy: leaveType.accrual_start_policy,
        reset_cycle: leaveType.reset_cycle,
        carry_over_policy: leaveType.carry_over_policy || "none",
    };
}
