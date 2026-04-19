// @ts-nocheck
import { router } from "@inertiajs/react";
import { ArrowLeft, LoaderCircle, Save } from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";

import { Button } from "@/Components/ui/button";
import { DatePicker } from "@/Components/ui/date-picker";
import { TimePicker } from "@/Components/ui/time-picker";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/Components/ui/select";
import { toast } from "@/lib/toast";
import {
    createOvertimeRequest,
    fetchOvertimeRequests,
    updateOvertimeRequest,
} from "@/services/overtime-requests";
import type {
    OvertimeRequest,
    OvertimeRequestFormValues,
    OvertimeRequestPayload,
} from "@/types/overtime-request";

import {
    PortalOvertimeWorkspaceShell,
    buildOvertimeRequestForm,
} from "./shared";

type OvertimeRequestFormPageProps = {
    mode: "create" | "edit";
    overtimeRequest: OvertimeRequest | null;
};

export default function PortalOvertimeRequestFormPage({
    mode,
    overtimeRequest,
}: OvertimeRequestFormPageProps) {
    const isEdit = mode === "edit";
    const [form, setForm] = useState(
        buildOvertimeRequestForm(
            overtimeRequest
                ? {
                      overtime_date: overtimeRequest.overtime_date,
                      start_time: overtimeRequest.start_time,
                      end_time: overtimeRequest.end_time,
                      filing_type: overtimeRequest.filing_type,
                      reason: overtimeRequest.reason,
                  }
                : { filing_type: "advance" },
        ),
    );
    const [filingTypeOptions, setFilingTypeOptions] = useState([]);
    const [employee, setEmployee] = useState(null);
    const [loadingOptions, setLoadingOptions] = useState(true);
    const [errors, setErrors] = useState<Record<string, string[]>>({});
    const [formError, setFormError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        setForm(
            buildOvertimeRequestForm(
                overtimeRequest
                    ? {
                          overtime_date: overtimeRequest.overtime_date,
                          start_time: overtimeRequest.start_time,
                          end_time: overtimeRequest.end_time,
                          filing_type: overtimeRequest.filing_type,
                          reason: overtimeRequest.reason,
                      }
                    : { filing_type: "advance" },
            ),
        );
        setErrors({});
        setFormError("");
        setSubmitting(false);
    }, [overtimeRequest, mode]);

    useEffect(() => {
        void loadOptions();
    }, []);

    const loadOptions = async () => {
        try {
            setLoadingOptions(true);
            const response = await fetchOvertimeRequests({
                search: "",
                status: "",
                filing_type: "",
                page: 1,
                per_page: 10,
            });
            setFilingTypeOptions(response.options.filing_types);
            setEmployee(response.employee);
        } catch {
            setFormError("Unable to load overtime request options right now.");
        } finally {
            setLoadingOptions(false);
        }
    };

    const selectedFilingType = useMemo(
        () =>
            filingTypeOptions.find((item) => item.value === form.filing_type) ??
            null,
        [filingTypeOptions, form.filing_type],
    );

    const setField = (key: keyof OvertimeRequestFormValues, value: string) => {
        setForm((current) => ({ ...current, [key]: value }));
        setErrors((current) => ({ ...current, [key]: [] }));
    };

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setSubmitting(true);
        setFormError("");
        setErrors({});

        try {
            const payload: OvertimeRequestPayload = {
                overtime_date: form.overtime_date,
                start_time: form.start_time,
                end_time: form.end_time,
                filing_type: form.filing_type,
                reason: form.reason,
            };

            if (isEdit && overtimeRequest?.id) {
                await toast.promise(
                    updateOvertimeRequest(overtimeRequest.id, payload),
                    {
                        loading: {
                            title: "Saving OT request",
                            description: "Updating your overtime request.",
                        },
                        success: {
                            title: "OT request updated",
                            description:
                                "Your overtime request was saved successfully.",
                        },
                        error: {
                            title: "Save failed",
                            description:
                                "The overtime request could not be saved.",
                        },
                    },
                );
            } else {
                await toast.promise(createOvertimeRequest(payload), {
                    loading: {
                        title: "Creating OT request",
                        description: "Submitting your overtime request.",
                    },
                    success: {
                        title: "OT request created",
                        description:
                            "Your overtime request was submitted successfully.",
                    },
                    error: {
                        title: "Save failed",
                        description: "The overtime request could not be saved.",
                    },
                });
            }

            router.visit("/portal/overtime");
        } catch (submitError: any) {
            if (submitError?.response?.status === 422) {
                setErrors(submitError.response.data.errors || {});
                setFormError(
                    submitError.response.data.message ||
                        "Please review the highlighted OT request fields.",
                );
            } else {
                setFormError("Unable to save the overtime request right now.");
            }
        } finally {
            setSubmitting(false);
        }
    };

    const title = isEdit ? "Edit OT Request" : "Create OT Request";

    return (
        <PortalOvertimeWorkspaceShell
            title={title}
            description="Your employee profile is used automatically when this OT request is submitted."
            breadcrumb={["Portal", "OT Request", isEdit ? "Edit" : "Create"]}
            contentClassName="py-4 md:py-6"
        >
            <form
                onSubmit={submit}
                className="flex min-h-[calc(100vh-10rem)] flex-1 flex-col overflow-hidden rounded-[2rem] border border-white/10 bg-white/5 shadow-2xl backdrop-blur-xl"
            >
                <div className="z-20 px-5 py-4 border-b border-white/10 bg-slate-950/80 backdrop-blur-xl md:px-6">
                    <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                        <div>
                            <h2 className="text-xl font-semibold text-white">
                                {title}
                            </h2>
                            <p className="mt-1 text-sm text-slate-400">
                                Complete the OT request details below.
                            </p>
                        </div>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => router.visit("/portal/overtime")}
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
                    <div className="grid gap-6 xl:grid-cols-[1.3fr_0.7fr]">
                        <section className="grid gap-6">
                            <div className="p-5 border rounded-3xl border-white/10 bg-slate-950/40">
                                <p className="text-sm font-medium uppercase tracking-[0.24em] text-emerald-300">
                                    Request details
                                </p>
                                <div className="grid gap-4 mt-5 md:grid-cols-2">
                                    <Field
                                        label="OT Date"
                                        required
                                        error={errors.overtime_date?.[0]}
                                    >
                                        <DatePicker
                                            value={form.overtime_date}
                                            onChange={(value) =>
                                                setField("overtime_date", value)
                                            }
                                            className="rounded-2xl"
                                        />
                                    </Field>
                                    <Field
                                        label="Start Time"
                                        required
                                        error={errors.start_time?.[0]}
                                    >
                                        <TimePicker
                                            value={form.start_time}
                                            onChange={(value) =>
                                                setField("start_time", value)
                                            }
                                            className="rounded-2xl"
                                        />
                                    </Field>
                                    <Field
                                        label="End Time"
                                        required
                                        error={errors.end_time?.[0]}
                                    >
                                        <TimePicker
                                            value={form.end_time}
                                            onChange={(value) =>
                                                setField("end_time", value)
                                            }
                                            className="rounded-2xl"
                                        />
                                    </Field>
                                    <Field
                                        label="Filing Type"
                                        required
                                        error={errors.filing_type?.[0]}
                                    >
                                        <Select
                                            value={form.filing_type || undefined}
                                            onValueChange={(value) =>
                                                setField("filing_type", value)
                                            }
                                            disabled={loadingOptions}
                                        >
                                            <SelectTrigger>
                                                <SelectValue
                                                    placeholder={
                                                        loadingOptions
                                                            ? "Loading filing types..."
                                                            : "Select filing type"
                                                    }
                                                />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {filingTypeOptions.map((item) => (
                                                    <SelectItem
                                                        key={item.value}
                                                        value={item.value}
                                                    >
                                                        {item.label}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </Field>
                                </div>
                                <div className="mt-4">
                                    <Field
                                        label="Reason"
                                        required
                                        error={errors.reason?.[0]}
                                    >
                                        <textarea
                                            value={form.reason}
                                            onChange={(event) =>
                                                setField(
                                                    "reason",
                                                    event.target.value,
                                                )
                                            }
                                            rows={7}
                                            className="w-full px-3 py-3 text-sm text-white transition border outline-none app-scrollbar min-h-40 rounded-2xl border-white/10 bg-white/5 focus:border-emerald-400/40 focus:ring-1 focus:ring-emerald-400/40"
                                            placeholder="Explain the purpose of the overtime request."
                                        />
                                    </Field>
                                </div>
                            </div>
                        </section>

                        <section className="grid content-start gap-6">
                            <div className="p-5 border rounded-3xl border-white/10 bg-slate-950/40">
                                <p className="text-sm font-medium uppercase tracking-[0.24em] text-sky-300">
                                    Employee context
                                </p>
                                <div className="mt-4 space-y-3 text-sm text-slate-300">
                                    <InfoRow
                                        label="Employee"
                                        value={employee?.full_name || "Loading..."}
                                    />
                                    <InfoRow
                                        label="Employee Code"
                                        value={employee?.employee_code || "N/A"}
                                    />
                                    <InfoRow
                                        label="Department"
                                        value={employee?.department || "N/A"}
                                    />
                                    <InfoRow
                                        label="Section"
                                        value={employee?.section || "N/A"}
                                    />
                                </div>
                            </div>
                            <div className="p-5 border rounded-3xl border-white/10 bg-slate-950/40">
                                <p className="text-sm font-medium uppercase tracking-[0.24em] text-violet-300">
                                    Filing context
                                </p>
                                <div className="mt-4 space-y-3 text-sm text-slate-300">
                                    <InfoRow
                                        label="Selected Filing Type"
                                        value={
                                            selectedFilingType?.label ||
                                            "No filing type selected"
                                        }
                                    />
                                    <InfoRow
                                        label="Time Range"
                                        value={
                                            form.start_time && form.end_time
                                                ? `${formatDisplayTime(form.start_time)} - ${formatDisplayTime(form.end_time)}`
                                                : "N/A"
                                        }
                                    />
                                    <InfoRow
                                        label="OT Date"
                                        value={form.overtime_date || "N/A"}
                                    />
                                </div>
                            </div>
                        </section>
                    </div>
                </div>

                <div className="sticky bottom-0 z-20 px-5 py-4 border-t border-white/10 bg-slate-950/85 backdrop-blur-xl md:px-6">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-sm text-slate-400">
                            Your employee ID is attached automatically when this
                            request is saved.
                        </p>
                        <div className="flex items-center gap-3">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => router.visit("/portal/overtime")}
                                className="h-11 rounded-2xl border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 hover:text-white"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                disabled={submitting}
                                className="px-6 text-white h-11 rounded-2xl bg-emerald-500 hover:bg-emerald-400 hover:text-white"
                            >
                                {submitting ? (
                                    <LoaderCircle className="w-4 h-4 text-white animate-spin" />
                                ) : (
                                    <Save className="w-4 h-4 text-white" />
                                )}
                                {submitting
                                    ? "Saving..."
                                    : isEdit
                                      ? "Save Changes"
                                      : "Create OT Request"}
                            </Button>
                        </div>
                    </div>
                </div>
            </form>
        </PortalOvertimeWorkspaceShell>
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
                {required ? <span className="ml-1 text-rose-300">*</span> : null}
            </span>
            {children}
            {error ? <span className="text-xs text-rose-300">{error}</span> : null}
        </label>
    );
}

function InfoRow({ label, value }: { label: string; value: string }) {
    return (
        <div className="px-4 py-3 border rounded-2xl border-white/10 bg-white/5">
            <p className="text-xs uppercase tracking-[0.2em] text-slate-500">
                {label}
            </p>
            <p className="mt-2 text-sm text-slate-200">{value}</p>
        </div>
    );
}

function formatDisplayTime(value: string) {
    if (!value || !/^\d{2}:\d{2}$/.test(value)) {
        return value || "N/A";
    }

    const [hourString, minute] = value.split(":");
    const hour = Number(hourString);
    const period = hour >= 12 ? "PM" : "AM";
    const normalizedHour = hour % 12 || 12;

    return `${String(normalizedHour).padStart(2, "0")}:${minute} ${period}`;
}
