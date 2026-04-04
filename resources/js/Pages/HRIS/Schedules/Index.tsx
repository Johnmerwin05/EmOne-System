// @ts-nocheck
import { Head } from "@inertiajs/react";
import {
    ChevronDown,
    ChevronUp,
    LoaderCircle,
    PencilLine,
    RefreshCcw,
    Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from "@/Components/ui/collapsible";
import { ConfirmationDialog } from "@/Components/ui/confirmation-dialog";
import { DatePicker } from "@/Components/ui/date-picker";
import { Input } from "@/Components/ui/input";
import { RadioItem } from "@/Components/ui/radio-group";
import { TimePicker } from "@/Components/ui/time-picker";
import { useDataMutationRefresh } from "@/lib/data-sync";
import { toast } from "@/lib/toast";
import { ManagementWorkspaceShell, SectionCard } from "@/Pages/HRIS/shared";
import {
    createScheduleAssignment,
    deleteScheduleAssignment,
    fetchScheduleAssignments,
    updateScheduleAssignment,
} from "@/services/calendar-management";

const workingDayOptions = [
    { value: 1, label: "Mon" },
    { value: 2, label: "Tue" },
    { value: 3, label: "Wed" },
    { value: 4, label: "Thu" },
    { value: 5, label: "Fri" },
    { value: 6, label: "Sat" },
    { value: 7, label: "Sun" },
];

const panel =
    "rounded-3xl border border-slate-200/70 bg-white/85 p-5 shadow-xl backdrop-blur-xl dark:border-white/10 dark:bg-white/5";
const input =
    "h-11 rounded-2xl border-slate-200/70 bg-white/80 text-slate-950 dark:border-white/10 dark:bg-white/5 dark:text-white";
const textarea =
    "min-h-28 w-full rounded-2xl border border-slate-200/70 bg-white/80 px-3 py-3 text-sm text-slate-950 outline-none transition focus:border-emerald-400/40 focus:ring-1 focus:ring-emerald-400/40 dark:border-white/10 dark:bg-white/5 dark:text-white";
const secondaryButton =
    "h-11 rounded-2xl border border-slate-200/70 bg-white px-4 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10";
const employeeBadge =
    "px-3 py-1 text-xs font-medium border rounded-full border-sky-300/30 bg-sky-500/10 text-sky-700 dark:border-sky-400/20 dark:text-sky-200";
const defaultAssignmentForm = (year) => ({
    employee_ids: [],
    schedule_name: "",
    time_in: "09:00",
    time_out: "18:00",
    start_date: `${year}-01-01`,
    end_date: `${year}-12-31`,
    working_days: [1, 2, 3, 4, 5],
    notes: "",
});

export default function HrisSchedulesIndex({ initialYear, permissions }) {
    const [year, setYear] = useState(initialYear);
    const [assignments, setAssignments] = useState([]);
    const [employees, setEmployees] = useState([]);
    const [loading, setLoading] = useState(true);
    const [employeeSearch, setEmployeeSearch] = useState("");
    const [assignmentErrors, setAssignmentErrors] = useState({});
    const [assignmentDelete, setAssignmentDelete] = useState(null);
    const [assignmentEditId, setAssignmentEditId] = useState(null);
    const [assignmentForm, setAssignmentForm] = useState(() =>
        defaultAssignmentForm(initialYear),
    );

    useEffect(() => {
        setAssignmentForm((current) =>
            assignmentEditId
                ? current
                : {
                      ...current,
                      start_date: `${year}-01-01`,
                      end_date: `${year}-12-31`,
                  },
        );
    }, [year]);

    useEffect(() => {
        void loadAssignments();
    }, [year]);

    const filteredEmployees = useMemo(() => {
        const search = employeeSearch.trim().toLowerCase();
        if (!search) return employees;
        return employees.filter((employee) =>
            [employee.full_name, employee.employee_code, employee.department]
                .filter(Boolean)
                .join(" ")
                .toLowerCase()
                .includes(search),
        );
    }, [employeeSearch, employees]);
    const allEmployeesSelected =
        employees.length > 0 &&
        employees.every((employee) =>
            assignmentForm.employee_ids.includes(employee.id),
        );

    async function loadAssignments() {
        try {
            setLoading(true);
            const response = await fetchScheduleAssignments(year);
            setAssignments(response.data);
            setEmployees(response.options.employees);
        } finally {
            setLoading(false);
        }
    }

    useDataMutationRefresh(["schedule-assignments"], () => {
        void loadAssignments();
    });

    function resetAssignmentForm() {
        setAssignmentEditId(null);
        setAssignmentErrors({});
        setEmployeeSearch("");
        setAssignmentForm(defaultAssignmentForm(year));
    }

    function startEditingAssignment(assignment) {
        setAssignmentEditId(assignment.id);
        setAssignmentErrors({});
        setEmployeeSearch("");
        setAssignmentForm({
            employee_ids: assignment.employees.map((employee) => employee.id),
            schedule_name: assignment.schedule.name,
            time_in: assignment.schedule.time_in,
            time_out: assignment.schedule.time_out,
            start_date: assignment.start_date,
            end_date: assignment.end_date,
            working_days: [...assignment.working_days].sort((a, b) => a - b),
            notes: assignment.notes ?? assignment.schedule.notes ?? "",
        });
    }

    async function submitAssignment() {
        setAssignmentErrors({});
        try {
            const payload = {
                ...assignmentForm,
                notes: assignmentForm.notes || undefined,
            };
            const isEditing = Boolean(assignmentEditId);
            const response = await toast.promise(
                isEditing
                    ? updateScheduleAssignment(assignmentEditId, payload)
                    : createScheduleAssignment(payload),
                {
                    loading: {
                        title: isEditing
                            ? "Updating assignment"
                            : "Assigning schedule",
                        description: isEditing
                            ? "Saving the selected schedule assignment."
                            : "Creating the bulk assignment.",
                    },
                    success: {
                        title: isEditing
                            ? "Assignment updated"
                            : "Schedule assigned",
                        description: isEditing
                            ? "The selected schedule assignment was updated."
                            : "The selected employees received the schedule.",
                    },
                    error: {
                        title: isEditing
                            ? "Update failed"
                            : "Assignment failed",
                        description: isEditing
                            ? "The schedule assignment could not be updated."
                            : "The schedule assignment could not be created.",
                    },
                },
            );
            resetAssignmentForm();
            await loadAssignments();
        } catch (error) {
            if (error?.response?.status === 422) {
                setAssignmentErrors(error.response.data.errors || {});
            }
        }
    }

    function toggleWorkingDay(dayValue) {
        setAssignmentForm((current) => {
            const isSelected = current.working_days.includes(dayValue);

            return {
                ...current,
                working_days: isSelected
                    ? current.working_days.filter((day) => day !== dayValue)
                    : [...current.working_days, dayValue].sort((a, b) => a - b),
            };
        });
    }

    function toggleEmployee(employeeId) {
        setAssignmentForm((current) => {
            const isSelected = current.employee_ids.includes(employeeId);

            return {
                ...current,
                employee_ids: isSelected
                    ? current.employee_ids.filter((id) => id !== employeeId)
                    : [...current.employee_ids, employeeId].sort(
                          (a, b) => a - b,
                      ),
            };
        });
    }

    function toggleAllEmployees() {
        setAssignmentForm((current) => ({
            ...current,
            employee_ids: allEmployeesSelected
                ? []
                : employees.map((employee) => employee.id),
        }));
    }

    return (
        <ManagementWorkspaceShell
            title="Schedule Assignment"
            description="Assign employee schedules in bulk using date ranges, working-day patterns, and reusable schedule details."
            breadcrumb={["HRIS", "Schedules"]}
        >
            <Head title="Schedule Assignment" />

            <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                {[
                    { label: "Selected year", value: year },
                    { label: "Assignments", value: assignments.length },
                    { label: "Available employees", value: employees.length },
                    {
                        label: "Working day pattern",
                        value: assignmentForm.working_days.length,
                    },
                ].map((item) => (
                    <SectionCard key={item.label}>
                        <p className="text-sm text-slate-500 dark:text-slate-400">
                            {item.label}
                        </p>
                        <p className="mt-3 text-3xl font-semibold text-slate-950 dark:text-white">
                            {item.value}
                        </p>
                    </SectionCard>
                ))}
            </section>

            <section className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
                <SectionCard className="space-y-4 ">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                        <div>
                            <p className="text-sm font-medium uppercase tracking-[0.24em] text-sky-600 dark:text-sky-300">
                                Bulk assignment
                            </p>
                            <h2 className="mt-2 text-2xl font-semibold text-slate-950 dark:text-white">
                                Create schedule range
                            </h2>
                        </div>
                    </div>

                    {permissions.can_assign_schedules ? (
                        <>
                            <div className="grid gap-4 md:grid-cols-2">
                                <label className="grid gap-2 text-sm text-slate-700 dark:text-slate-300">
                                    <span>Schedule name</span>
                                    <Input
                                        value={assignmentForm.schedule_name}
                                        onChange={(event) =>
                                            setAssignmentForm((current) => ({
                                                ...current,
                                                schedule_name:
                                                    event.target.value,
                                            }))
                                        }
                                        className={input}
                                    />
                                </label>
                                <div className="grid gap-4 md:grid-cols-2">
                                    <label className="grid gap-2 text-sm text-slate-700 dark:text-slate-300">
                                        <span>Time in</span>
                                        <TimePicker
                                            value={assignmentForm.time_in}
                                            onChange={(value) =>
                                                setAssignmentForm(
                                                    (current) => ({
                                                        ...current,
                                                        time_in: value,
                                                    }),
                                                )
                                            }
                                            className="border-slate-200/70 bg-white/80 text-slate-950 hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-white dark:hover:bg-white/10"
                                        />
                                    </label>
                                    <label className="grid gap-2 text-sm text-slate-700 dark:text-slate-300">
                                        <span>Time out</span>
                                        <TimePicker
                                            value={assignmentForm.time_out}
                                            onChange={(value) =>
                                                setAssignmentForm(
                                                    (current) => ({
                                                        ...current,
                                                        time_out: value,
                                                    }),
                                                )
                                            }
                                            className="border-slate-200/70 bg-white/80 text-slate-950 hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-white dark:hover:bg-white/10"
                                        />
                                    </label>
                                </div>
                            </div>

                            <div className="grid gap-4 md:grid-cols-2">
                                <label className="grid gap-2 text-sm text-slate-700 dark:text-slate-300">
                                    <span>Start date</span>
                                    <DatePicker
                                        value={assignmentForm.start_date}
                                        onChange={(value) =>
                                            setAssignmentForm((current) => ({
                                                ...current,
                                                start_date: value,
                                            }))
                                        }
                                        className="border-slate-200/70 bg-white/80 text-slate-950 hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-white dark:hover:bg-white/10"
                                    />
                                </label>
                                <label className="grid gap-2 text-sm text-slate-700 dark:text-slate-300">
                                    <span>End date</span>
                                    <DatePicker
                                        value={assignmentForm.end_date}
                                        onChange={(value) =>
                                            setAssignmentForm((current) => ({
                                                ...current,
                                                end_date: value,
                                            }))
                                        }
                                        className="border-slate-200/70 bg-white/80 text-slate-950 hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-white dark:hover:bg-white/10"
                                    />
                                </label>
                            </div>

                            <div className="grid gap-3 sm:grid-cols-4">
                                {workingDayOptions.map((option) => (
                                    <RadioItem
                                        key={option.value}
                                        checked={assignmentForm.working_days.includes(
                                            option.value,
                                        )}
                                        selectionRole="checkbox"
                                        onSelect={() =>
                                            toggleWorkingDay(option.value)
                                        }
                                        className="items-center"
                                    >
                                        {option.label}
                                    </RadioItem>
                                ))}
                            </div>

                            <div className="p-4 border rounded-3xl border-slate-200/70 bg-white/80 dark:border-white/10 dark:bg-white/5">
                                <Input
                                    value={employeeSearch}
                                    onChange={(event) =>
                                        setEmployeeSearch(event.target.value)
                                    }
                                    placeholder="Search employees"
                                    className={input}
                                />
                                <div className="mt-3">
                                    <RadioItem
                                        checked={allEmployeesSelected}
                                        selectionRole="checkbox"
                                        onSelect={toggleAllEmployees}
                                        className="bg-slate-50/70 dark:bg-slate-950/40"
                                    >
                                        <span className="font-medium">
                                            {allEmployeesSelected
                                                ? "Deselect all employees"
                                                : "Select all employees"}
                                        </span>
                                    </RadioItem>
                                </div>
                                <div className="grid gap-2 pr-1 mt-3 overflow-y-auto max-h-60">
                                    {filteredEmployees.map((employee) => (
                                        <RadioItem
                                            key={employee.id}
                                            checked={assignmentForm.employee_ids.includes(
                                                employee.id,
                                            )}
                                            selectionRole="checkbox"
                                            onSelect={() =>
                                                toggleEmployee(employee.id)
                                            }
                                            className="items-start bg-slate-50/70 dark:bg-slate-950/40"
                                        >
                                            <span>
                                                <span className="block font-medium text-slate-950 dark:text-white">
                                                    {employee.full_name}
                                                </span>
                                                <span className="block text-xs text-slate-500 dark:text-slate-400">
                                                    {employee.employee_code} •{" "}
                                                    {employee.department ||
                                                        "No department"}
                                                </span>
                                            </span>
                                        </RadioItem>
                                    ))}
                                </div>
                            </div>

                            <textarea
                                value={assignmentForm.notes}
                                onChange={(event) =>
                                    setAssignmentForm((current) => ({
                                        ...current,
                                        notes: event.target.value,
                                    }))
                                }
                                rows={4}
                                className={textarea}
                            />
                            {assignmentErrors.employee_ids?.[0] ? (
                                <p className="text-sm text-rose-400">
                                    {assignmentErrors.employee_ids[0]}
                                </p>
                            ) : null}
                            <div className="flex justify-end gap-3">
                                {assignmentEditId ? (
                                    <button
                                        type="button"
                                        onClick={resetAssignmentForm}
                                        className={secondaryButton}
                                    >
                                        Cancel
                                    </button>
                                ) : null}
                                <button
                                    type="button"
                                    onClick={submitAssignment}
                                    className="px-5 text-sm font-medium text-white transition h-11 rounded-2xl bg-sky-500 hover:bg-sky-400"
                                >
                                    {assignmentEditId
                                        ? "Save changes"
                                        : "Assign schedule"}
                                </button>
                            </div>
                        </>
                    ) : (
                        <div
                            className={`${panel} text-sm text-amber-800 dark:text-amber-100`}
                        >
                            You can view assignments on this page, but only
                            authorized schedulers can create them.
                        </div>
                    )}
                </SectionCard>

                <SectionCard className="flex h-full max-h-[1000px] flex-col">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-2xl font-semibold text-slate-950 dark:text-white">
                            Existing assignments
                        </h2>

                        <button
                            type="button"
                            onClick={() => {
                                void loadAssignments();
                            }}
                            className={secondaryButton}
                        >
                            <RefreshCcw className="inline w-4 h-4 mr-2" />
                            Refresh
                        </button>
                    </div>
                    <div className="flex-1 pr-1 mt-4 overflow-y-auto">
                        {loading ? (
                            <div
                                className={`${panel} text-center text-sm text-slate-500 dark:text-slate-400`}
                            >
                                <LoaderCircle className="inline w-4 h-4 mr-2 animate-spin" />
                                Loading schedule assignments...
                            </div>
                        ) : assignments.length === 0 ? (
                            <div
                                className={`${panel} text-center text-sm text-slate-500 dark:text-slate-400`}
                            >
                                No schedule assignments found for {year}.
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {assignments.map((assignment) => (
                                    <div
                                        key={assignment.id}
                                        className="p-4 border rounded-2xl border-slate-200/70 bg-white/80 dark:border-white/10 dark:bg-white/5"
                                    >
                                        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                                            <div>
                                                <p className="text-base font-semibold text-slate-950 dark:text-white">
                                                    {assignment.schedule.name}
                                                </p>
                                                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                                                    {
                                                        assignment.schedule
                                                            .time_in
                                                    }{" "}
                                                    -{" "}
                                                    {
                                                        assignment.schedule
                                                            .time_out
                                                    }{" "}
                                                    • {assignment.start_date} to{" "}
                                                    {assignment.end_date}
                                                </p>
                                                <AssignmentEmployees
                                                    assignment={assignment}
                                                />
                                            </div>
                                            {permissions.can_assign_schedules ? (
                                                <div className="flex gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            startEditingAssignment(
                                                                assignment,
                                                            )
                                                        }
                                                        className="h-8 px-3 text-sm font-medium transition border rounded-2xl border-slate-300/50 bg-white/70 text-slate-700 hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
                                                    >
                                                        <PencilLine className="w-4 h-4 " />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setAssignmentDelete(
                                                                assignment,
                                                            )
                                                        }
                                                        className="h-8 px-3 text-sm font-medium transition border rounded-2xl border-rose-300/30 bg-rose-500/10 text-rose-700 hover:bg-rose-500/20 dark:border-rose-400/20 dark:text-rose-200"
                                                    >
                                                        <Trash2 className="w-4 h-4 " />
                                                    </button>
                                                </div>
                                            ) : null}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </SectionCard>
            </section>

            <ConfirmationDialog
                open={Boolean(assignmentDelete)}
                onOpenChange={(open) => !open && setAssignmentDelete(null)}
                title="Delete schedule assignment?"
                description="This removes the selected bulk schedule assignment."
                confirmText="Delete assignment"
                onConfirm={async () => {
                    await deleteScheduleAssignment(assignmentDelete.id);
                    setAssignments((current) =>
                        current.filter(
                            (item) => item.id !== assignmentDelete.id,
                        ),
                    );
                    setAssignmentDelete(null);
                }}
                tone="destructive"
            />
        </ManagementWorkspaceShell>
    );
}

function AssignmentEmployees({ assignment }) {
    const [open, setOpen] = useState(false);
    const previewEmployees = assignment.employees.slice(0, 3);
    const remainingEmployees = assignment.employees.slice(3);

    return (
        <div className="mt-3">
            <div className="flex flex-wrap gap-2">
                {previewEmployees.map((employee) => (
                    <span
                        key={`${assignment.id}-${employee.id}`}
                        className={employeeBadge}
                    >
                        {employee.full_name}
                    </span>
                ))}
            </div>

            {remainingEmployees.length > 0 ? (
                <Collapsible
                    open={open}
                    onOpenChange={setOpen}
                    className="mt-2 space-y-2"
                >
                    <CollapsibleTrigger className="inline-flex items-center gap-2 text-xs font-medium transition text-sky-700 hover:text-sky-600 dark:text-sky-200 dark:hover:text-sky-100">
                        {open ? (
                            <>
                                <ChevronUp className="w-4 h-4" />
                                Show fewer employees
                            </>
                        ) : (
                            <>
                                <ChevronDown className="w-4 h-4" />
                                Show {remainingEmployees.length} more employee
                                {remainingEmployees.length > 1 ? "s" : ""}
                            </>
                        )}
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                        <div className="flex flex-wrap gap-2">
                            {remainingEmployees.map((employee) => (
                                <span
                                    key={`${assignment.id}-${employee.id}`}
                                    className={employeeBadge}
                                >
                                    {employee.full_name}
                                </span>
                            ))}
                        </div>
                    </CollapsibleContent>
                </Collapsible>
            ) : null}
        </div>
    );
}
