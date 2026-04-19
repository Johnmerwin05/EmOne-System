// @ts-nocheck
import { Head } from "@inertiajs/react";
import {
    LoaderCircle,
    PencilLine,
    Plus,
    RefreshCcw,
    Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";

import { ConfirmationDialog } from "@/Components/ui/confirmation-dialog";
import { DatePicker } from "@/Components/ui/date-picker";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/Components/ui/dialog";
import { Input } from "@/Components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/Components/ui/select";
import { useDataMutationRefresh } from "@/lib/data-sync";
import { YearCalendarGrid } from "@/Components/year-calendar-grid";
import { toast } from "@/lib/toast";
import { ManagementWorkspaceShell, SectionCard } from "@/Pages/HRIS/shared";
import {
    createHoliday,
    deleteHoliday,
    fetchWorkCalendar,
    updateHoliday,
} from "@/services/calendar-management";

const panel =
    "rounded-3xl border border-slate-200/70 bg-white/85 p-5 shadow-xl backdrop-blur-xl dark:border-white/10 dark:bg-white/5";
const input =
    "h-11 rounded-2xl border-slate-200/70 bg-white/80 text-slate-950 dark:border-white/10 dark:bg-white/5 dark:text-white";
const textarea =
    "min-h-28 w-full rounded-2xl border border-slate-200/70 bg-white/80 px-3 py-3 text-sm text-slate-950 outline-none transition focus:border-emerald-400/40 focus:ring-1 focus:ring-emerald-400/40 dark:border-white/10 dark:bg-white/5 dark:text-white";
const secondaryButton =
    "h-11 rounded-2xl border border-slate-200/70 bg-white px-4 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10";

const holidayTypeOptions = [
    { value: "regular_holiday", label: "Regular Holiday" },
    {
        value: "special_non_working_holiday",
        label: "Special Non-Working Holiday",
    },
    { value: "special_working_holiday", label: "Special Working Holiday" },
    { value: "company_holiday", label: "Company Holiday" },
    { value: "company_event", label: "Company Event" },
];

function holidayTypeLabelClass(holidayType) {
    if (holidayType === "regular_holiday") {
        return "text-rose-600 dark:text-rose-300";
    }

    if (holidayType === "special_non_working_holiday") {
        return "text-amber-600 dark:text-amber-300";
    }

    if (holidayType === "special_working_holiday") {
        return "text-violet-600 dark:text-violet-300";
    }

    if (holidayType === "company_holiday") {
        return "text-fuchsia-600 dark:text-fuchsia-300";
    }

    if (holidayType === "company_event") {
        return "text-teal-600 dark:text-teal-300";
    }

    return "text-slate-500 dark:text-slate-400";
}

export default function HrisCalendarIndex({ initialYear, permissions }) {
    const [year, setYear] = useState(initialYear);
    const [calendar, setCalendar] = useState(null);
    const [calendarLoading, setCalendarLoading] = useState(true);
    const [holidayDialogOpen, setHolidayDialogOpen] = useState(false);
    const [holidayForm, setHolidayForm] = useState({
        id: null,
        date: `${initialYear}-01-01`,
        name: "",
        holiday_type: "regular_holiday",
        description: "",
    });
    const [holidayDelete, setHolidayDelete] = useState(null);

    useEffect(() => {
        setHolidayForm((current) => ({ ...current, date: `${year}-01-01` }));
    }, [year]);

    useEffect(() => {
        void loadCalendar();
    }, [year]);

    function openNewHolidayDialog() {
        setHolidayForm({
            id: null,
            date: `${year}-01-01`,
            name: "",
            holiday_type: "regular_holiday",
            description: "",
        });
        setHolidayDialogOpen(true);
    }

    async function loadCalendar() {
        try {
            setCalendarLoading(true);
            const response = await fetchWorkCalendar(year);
            setCalendar(response.data);
        } finally {
            setCalendarLoading(false);
        }
    }

    useDataMutationRefresh(["work-calendar"], () => {
        void loadCalendar();
    });

    function openHolidayDialogForDay(day) {
        if (!permissions.can_manage_calendar) return;

        setHolidayForm({
            id: day.holiday?.id ?? null,
            date: day.date,
            name: day.holiday?.name ?? "",
            holiday_type: day.holiday?.holiday_type ?? "regular_holiday",
            description: day.holiday?.description ?? "",
        });
        setHolidayDialogOpen(true);
    }

    async function submitHoliday() {
        const request = holidayForm.id
            ? updateHoliday(year, holidayForm.id, holidayForm)
            : createHoliday(year, holidayForm);
        const response = await toast.promise(request, {
            loading: {
                title: holidayForm.id ? "Updating entry" : "Saving entry",
                description: "Refreshing the company calendar.",
            },
            success: {
                title: "Entry saved",
                description: "The yearly company calendar was updated.",
            },
            error: {
                title: "Entry save failed",
                description: "The calendar changes could not be saved.",
            },
        });
        setCalendar(response.data);
        setHolidayDialogOpen(false);
    }

    return (
        <ManagementWorkspaceShell
            title="Calendar Management"
            description="Manage the yearly work calendar and official holiday releases in one focused HRIS workspace."
            breadcrumb={["HRIS", "Calendar"]}
        >
            <Head title="Calendar Management" />

            <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {[
                    { label: "Selected year", value: year },
                    {
                        label: "Working days",
                        value: calendar?.summary.working_days ?? 0,
                    },
                    {
                        label: "Calendar entries",
                        value: calendar?.summary.holiday_count ?? 0,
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

            <section className="grid gap-6 xl:grid-cols-[1.25fr_0.75fr]">
                <SectionCard className="space-y-5">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                        <div>
                            <p className="text-sm font-medium uppercase tracking-[0.24em] text-emerald-600 dark:text-emerald-300">
                                Company calendar
                            </p>
                            <h2 className="mt-2 text-2xl font-semibold text-slate-950 dark:text-white">
                                Yearly workday map
                            </h2>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setYear((value) => value - 1)}
                                className={secondaryButton}
                            >
                                Previous
                            </button>
                            <Input
                                value={String(year)}
                                onChange={(event) =>
                                    setYear(Number(event.target.value) || year)
                                }
                                className="text-center h-11 w-28 rounded-2xl border-slate-200/70 bg-white/80 text-slate-950 dark:border-white/10 dark:bg-white/5 dark:text-white"
                            />
                            <button
                                type="button"
                                onClick={() => setYear((value) => value + 1)}
                                className={secondaryButton}
                            >
                                Next
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    void loadCalendar();
                                }}
                                className={secondaryButton}
                            >
                                <RefreshCcw className="inline w-4 h-4 mr-2" />
                                Refresh
                            </button>
                        </div>
                    </div>

                    {calendarLoading || !calendar ? (
                        <div
                            className={`${panel} text-center text-sm text-slate-500 dark:text-slate-400`}
                        >
                            <LoaderCircle className="inline w-4 h-4 mr-2 animate-spin" />
                            Loading yearly calendar...
                        </div>
                    ) : (
                        <YearCalendarGrid
                            days={calendar.days}
                            interactive={permissions.can_manage_calendar}
                            onToggleDay={openHolidayDialogForDay}
                        />
                    )}
                </SectionCard>

                <SectionCard className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                        <h2 className="text-2xl font-semibold text-slate-950 dark:text-white">
                            Company calendar entries
                        </h2>
                        {permissions.can_manage_calendar ? (
                            <button
                                type="button"
                                onClick={openNewHolidayDialog}
                                className="h-10 px-4 text-sm font-medium text-white transition rounded-2xl bg-amber-500 hover:bg-amber-400"
                            >
                                Add entry
                            </button>
                        ) : null}
                    </div>
                    {!calendar || calendar.holidays.length === 0 ? (
                        <div
                            className={`${panel} text-center text-sm text-slate-500 dark:text-slate-400`}
                        >
                            No calendar entries published for {year} yet.
                        </div>
                    ) : (
                        calendar.holidays.map((holiday) => (
                            <div
                                key={holiday.id}
                                className="p-4 border rounded-2xl border-slate-200/70 bg-white/80 dark:border-white/10 dark:bg-white/5"
                            >
                                <div className="flex items-start justify-between gap-4">
                                    <div>
                                        <p className="text-sm font-semibold text-slate-950 dark:text-white">
                                            {holiday.name}
                                        </p>
                                        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                                            {holiday.date}
                                        </p>
                                        <p
                                            className={`mt-1 text-xs font-medium uppercase tracking-[0.16em] ${holidayTypeLabelClass(
                                                holiday.holiday_type,
                                            )}`}
                                        >
                                            {holiday.holiday_type_label}
                                        </p>
                                        {holiday.description ? (
                                            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                                                {holiday.description}
                                            </p>
                                        ) : null}
                                    </div>
                                    {permissions.can_manage_calendar ? (
                                        <div className="flex gap-2">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setHolidayForm({
                                                        id: holiday.id,
                                                        date: holiday.date,
                                                        name: holiday.name,
                                                        holiday_type:
                                                            holiday.holiday_type,
                                                        description:
                                                            holiday.description ||
                                                            "",
                                                    });
                                                    setHolidayDialogOpen(true);
                                                }}
                                                className="p-2 transition bg-white border rounded-2xl border-slate-200/70 text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
                                            >
                                                <PencilLine className="w-4 h-4" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setHolidayDelete(holiday)
                                                }
                                                className="p-2 transition border rounded-2xl border-rose-300/30 bg-rose-500/10 text-rose-700 hover:bg-rose-500/20 dark:border-rose-400/20 dark:text-rose-200"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    ) : null}
                                </div>
                            </div>
                        ))
                    )}
                </SectionCard>
            </section>

            <Dialog
                open={holidayDialogOpen}
                onOpenChange={setHolidayDialogOpen}
            >
                <DialogContent className="p-0 bg-white border-slate-200/70 dark:border-white/10 dark:bg-slate-950">
                    <DialogHeader className="px-6 pt-6 pb-5 border-b border-slate-200/70 dark:border-white/10">
                        <DialogTitle className="text-slate-950 dark:text-white">
                            {holidayForm.id
                                ? "Edit calendar entry"
                                : "Add calendar entry"}
                        </DialogTitle>
                        <DialogDescription className="text-slate-600 dark:text-slate-300">
                            Clicking a calendar date opens this form so HR can
                            publish a company calendar entry for that day.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="px-6 py-5 space-y-4">
                        <DatePicker
                            value={holidayForm.date}
                            onChange={(value) =>
                                setHolidayForm((current) => ({
                                    ...current,
                                    date: value,
                                }))
                            }
                            className="border-slate-200/70 bg-white/80 text-slate-950 hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-white dark:hover:bg-white/10"
                        />
                        <Input
                            value={holidayForm.name}
                            onChange={(event) =>
                                setHolidayForm((current) => ({
                                    ...current,
                                    name: event.target.value,
                                }))
                            }
                            placeholder="Entry name"
                            className={input}
                        />
                        <Select
                            value={holidayForm.holiday_type}
                            onValueChange={(value) =>
                                setHolidayForm((current) => ({
                                    ...current,
                                    holiday_type: value,
                                }))
                            }
                        >
                            <SelectTrigger className={input}>
                                <SelectValue placeholder="Select entry type" />
                            </SelectTrigger>
                            <SelectContent>
                                {holidayTypeOptions.map((option) => (
                                    <SelectItem
                                        key={option.value}
                                        value={option.value}
                                    >
                                        {option.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <textarea
                            value={holidayForm.description}
                            onChange={(event) =>
                                setHolidayForm((current) => ({
                                    ...current,
                                    description: event.target.value,
                                }))
                            }
                            rows={4}
                            className={textarea}
                        />
                    </div>
                    <DialogFooter className="px-6 py-4 border-t border-slate-200/70 bg-slate-50/90 dark:border-white/10 dark:bg-slate-950/80">
                        <button
                            type="button"
                            onClick={() => setHolidayDialogOpen(false)}
                            className={secondaryButton}
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={submitHoliday}
                            className="px-5 text-sm font-medium text-white transition h-11 rounded-2xl bg-amber-500 hover:bg-amber-400"
                        >
                            Save entry
                        </button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <ConfirmationDialog
                open={Boolean(holidayDelete)}
                onOpenChange={(open) => !open && setHolidayDelete(null)}
                title="Delete calendar entry?"
                description="This removes the selected entry from the yearly calendar."
                confirmText="Delete entry"
                onConfirm={async () => {
                    const response = await deleteHoliday(
                        year,
                        holidayDelete.id,
                    );
                    setCalendar(response.data);
                    setHolidayDelete(null);
                }}
                tone="destructive"
            />
        </ManagementWorkspaceShell>
    );
}
