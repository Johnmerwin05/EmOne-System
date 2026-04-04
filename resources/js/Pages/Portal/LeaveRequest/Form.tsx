// @ts-nocheck
import { router } from "@inertiajs/react";
import { ArrowLeft, LoaderCircle, Save } from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { differenceInCalendarDays, parseISO } from "date-fns";

import { Button } from "@/Components/ui/button";
import { DatePicker } from "@/Components/ui/date-picker";
import { Input } from "@/Components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/Components/ui/select";
import { toast } from "@/lib/toast";
import {
    createLeaveRequest,
    fetchLeaveRequests,
    updateLeaveRequest,
} from "@/services/leave-requests";
import type {
    LeaveRequest,
    LeaveRequestFormValues,
    LeaveRequestPayload,
} from "@/types/leave-request";

import { PortalLeaveWorkspaceShell, buildLeaveRequestForm } from "./shared";

type LeaveRequestFormPageProps = {
    mode: "create" | "edit";
    leaveRequest: LeaveRequest | null;
};

export default function PortalLeaveRequestFormPage({
    mode,
    leaveRequest,
}: LeaveRequestFormPageProps) {
    const isEdit = mode === "edit";
    const [form, setForm] = useState(
        buildLeaveRequestForm(
            leaveRequest
                ? {
                      leave_type_id: String(leaveRequest.leave_type_id || ""),
                      start_date: leaveRequest.start_date,
                      end_date: leaveRequest.end_date,
                      number_of_days: String(leaveRequest.number_of_days),
                      reason: leaveRequest.reason,
                  }
                : null,
        ),
    );
    const [leaveTypeOptions, setLeaveTypeOptions] = useState([]);
    const [employee, setEmployee] = useState(null);
    const [loadingOptions, setLoadingOptions] = useState(true);
    const [errors, setErrors] = useState<Record<string, string[]>>({});
    const [formError, setFormError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        setForm(
            buildLeaveRequestForm(
                leaveRequest
                    ? {
                          leave_type_id: String(
                              leaveRequest.leave_type_id || "",
                          ),
                          start_date: leaveRequest.start_date,
                          end_date: leaveRequest.end_date,
                          number_of_days: String(leaveRequest.number_of_days),
                          reason: leaveRequest.reason,
                      }
                    : null,
            ),
        );
        setErrors({});
        setFormError("");
        setSubmitting(false);
    }, [leaveRequest, mode]);

    useEffect(() => {
        void loadOptions();
    }, []);

    useEffect(() => {
        if (!form.start_date || !form.end_date) return;

        const startDate = parseISO(form.start_date);
        const endDate = parseISO(form.end_date);

        if (
            Number.isNaN(startDate.getTime()) ||
            Number.isNaN(endDate.getTime()) ||
            endDate < startDate
        )
            return;

        setForm((current) => ({
            ...current,
            number_of_days: String(
                differenceInCalendarDays(endDate, startDate) + 1,
            ),
        }));
    }, [form.start_date, form.end_date]);

    const loadOptions = async () => {
        try {
            setLoadingOptions(true);
            const response = await fetchLeaveRequests({
                search: "",
                status: "",
                leave_type_id: "",
                page: 1,
                per_page: 10,
            });
            setLeaveTypeOptions(response.options.leave_types);
            setEmployee(response.employee);
        } catch {
            setFormError("Unable to load leave request options right now.");
        } finally {
            setLoadingOptions(false);
        }
    };

    const selectedLeaveType = useMemo(
        () =>
            leaveTypeOptions.find(
                (item) => String(item.id) === form.leave_type_id,
            ) ?? null,
        [leaveTypeOptions, form.leave_type_id],
    );

    const setField = (key: keyof LeaveRequestFormValues, value: string) => {
        setForm((current) => ({ ...current, [key]: value }));
        setErrors((current) => ({ ...current, [key]: [] }));
    };

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setSubmitting(true);
        setFormError("");
        setErrors({});

        try {
            const payload: LeaveRequestPayload = {
                leave_type_id: Number(form.leave_type_id),
                start_date: form.start_date,
                end_date: form.end_date,
                number_of_days: Number(form.number_of_days),
                reason: form.reason,
            };

            if (isEdit && leaveRequest?.id) {
                await toast.promise(
                    updateLeaveRequest(leaveRequest.id, payload),
                    {
                        loading: {
                            title: "Saving leave request",
                            description: "Updating your leave request.",
                        },
                        success: {
                            title: "Leave request updated",
                            description:
                                "Your leave request was saved successfully.",
                        },
                        error: {
                            title: "Save failed",
                            description:
                                "The leave request could not be saved.",
                        },
                    },
                );
            } else {
                await toast.promise(createLeaveRequest(payload), {
                    loading: {
                        title: "Creating leave request",
                        description: "Submitting your leave request.",
                    },
                    success: {
                        title: "Leave request created",
                        description:
                            "Your leave request was submitted successfully.",
                    },
                    error: {
                        title: "Save failed",
                        description: "The leave request could not be saved.",
                    },
                });
            }

            router.visit("/portal/leave-request");
        } catch (submitError: any) {
            if (submitError?.response?.status === 422) {
                setErrors(submitError.response.data.errors || {});
                setFormError(
                    submitError.response.data.message ||
                        "Please review the highlighted leave request fields.",
                );
            } else {
                setFormError("Unable to save the leave request right now.");
            }
        } finally {
            setSubmitting(false);
        }
    };

    const title = isEdit ? "Edit Leave Request" : "Create Leave Request";

    return (
        <PortalLeaveWorkspaceShell
            title={title}
            description="Your employee profile is used automatically when this request is submitted."
            breadcrumb={["Portal", "Leave Request", isEdit ? "Edit" : "Create"]}
            contentClassName="py-4 md:py-6 "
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
                                Complete the request details below.
                            </p>
                        </div>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() =>
                                router.visit("/portal/leave-request")
                            }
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
                                <div className="grid gap-4 mt-5 md:grid-cols-2 xl:grid-cols-3">
                                    <Field
                                        label="Leave Type"
                                        required
                                        error={errors.leave_type_id?.[0]}
                                    >
                                        <Select
                                            value={
                                                form.leave_type_id || undefined
                                            }
                                            onValueChange={(value) =>
                                                setField("leave_type_id", value)
                                            }
                                            disabled={loadingOptions}
                                        >
                                            <SelectTrigger>
                                                <SelectValue
                                                    placeholder={
                                                        loadingOptions
                                                            ? "Loading leave types..."
                                                            : "Select leave type"
                                                    }
                                                />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {leaveTypeOptions.map(
                                                    (item) => (
                                                        <SelectItem
                                                            key={item.id}
                                                            value={String(
                                                                item.id,
                                                            )}
                                                        >
                                                            {item.label}
                                                        </SelectItem>
                                                    ),
                                                )}
                                            </SelectContent>
                                        </Select>
                                    </Field>
                                    <Field
                                        label="Number of Days"
                                        required
                                        error={errors.number_of_days?.[0]}
                                    >
                                        <Input
                                            value={form.number_of_days}
                                            readOnly
                                            className="text-white h-11 rounded-2xl border-white/10 bg-white/5"
                                        />
                                    </Field>
                                    <Field
                                        label="Start Date"
                                        required
                                        error={errors.start_date?.[0]}
                                    >
                                        <DatePicker
                                            value={form.start_date}
                                            onChange={(value) =>
                                                setField("start_date", value)
                                            }
                                            className="rounded-2xl"
                                        />
                                    </Field>
                                    <Field
                                        label="End Date"
                                        required
                                        error={errors.end_date?.[0]}
                                    >
                                        <DatePicker
                                            value={form.end_date}
                                            onChange={(value) =>
                                                setField("end_date", value)
                                            }
                                            className="rounded-2xl"
                                        />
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
                                            placeholder="Explain the purpose of the leave request."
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
                                        value={
                                            employee?.full_name || "Loading..."
                                        }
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
                                    Leave type context
                                </p>
                                <div className="mt-4 space-y-3 text-sm text-slate-300">
                                    <InfoRow
                                        label="Selected Type"
                                        value={
                                            selectedLeaveType?.label ||
                                            "No leave type selected"
                                        }
                                    />
                                    <InfoRow
                                        label="Code"
                                        value={
                                            selectedLeaveType?.leave_type_code ||
                                            "N/A"
                                        }
                                    />
                                    <InfoRow
                                        label="Default Allocation"
                                        value={
                                            selectedLeaveType?.default_allocation !==
                                                null &&
                                            selectedLeaveType?.default_allocation !==
                                                undefined
                                                ? `${selectedLeaveType.default_allocation} days`
                                                : "N/A"
                                        }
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
                                onClick={() =>
                                    router.visit("/portal/leave-request")
                                }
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
                                      : "Create Leave Request"}
                            </Button>
                        </div>
                    </div>
                </div>
            </form>
        </PortalLeaveWorkspaceShell>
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
