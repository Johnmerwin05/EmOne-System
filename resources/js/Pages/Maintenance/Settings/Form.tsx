// @ts-nocheck
import { router } from "@inertiajs/react";
import { ArrowLeft, Building2, Globe2, LoaderCircle, Mail, MapPin, Phone, Save } from "lucide-react";
import { FormEvent, useMemo, useState } from "react";

import { Button } from "@/Components/ui/button";
import { Input } from "@/Components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/Components/ui/select";
import { emitSystemSettingsUpdated } from "@/hooks/use-system-settings";
import { toast } from "@/lib/toast";
import { ManagementWorkspaceShell } from "@/Pages/HRIS/shared";
import { updateSystemSettings } from "@/services/system-settings";

type TimezoneOption = {
    value: string;
    label: string;
};

type SettingsFormProps = {
    settings: {
        timezone: string;
        company_name: string;
        company_address: string | null;
        company_email: string | null;
        company_phone: string | null;
        holiday_pay_rules?: Record<string, unknown> | null;
    };
    timezoneOptions: TimezoneOption[];
};

export default function SystemSettingsPage({ settings, timezoneOptions }: SettingsFormProps) {
    const [form, setForm] = useState({
        timezone: settings.timezone || "UTC",
        company_name: settings.company_name || "",
        company_address: settings.company_address || "",
        company_email: settings.company_email || "",
        company_phone: settings.company_phone || "",
        holiday_pay_rules: settings.holiday_pay_rules || {},
    });
    const [holidayPayRulesText, setHolidayPayRulesText] = useState(
        JSON.stringify(settings.holiday_pay_rules || {}, null, 2),
    );
    const [errors, setErrors] = useState<Record<string, string[]>>({});
    const [formError, setFormError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const timezoneMap = useMemo(() => Object.fromEntries(timezoneOptions.map((option) => [option.value, option.label])), [timezoneOptions]);

    const setField = (key: string, value: string) => {
        setForm((current) => ({ ...current, [key]: value }));
        setErrors((current) => ({ ...current, [key]: [] }));
    };

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setSubmitting(true);
        setErrors({});
        setFormError("");

        try {
            let parsedHolidayRules = {};

            try {
                parsedHolidayRules = holidayPayRulesText.trim()
                    ? JSON.parse(holidayPayRulesText)
                    : {};
            } catch {
                setErrors((current) => ({
                    ...current,
                    holiday_pay_rules: ["Holiday pay rules must be valid JSON."],
                }));
                toast.error("Invalid holiday rule JSON", {
                    description:
                        "Please fix the holiday pay configuration before saving.",
                });
                setSubmitting(false);
                return;
            }

            const response = await toast.promise(updateSystemSettings({
                ...form,
                holiday_pay_rules: parsedHolidayRules,
            }), {
                loading: {
                    title: "Saving settings",
                    description: "Updating system defaults and attendance settings.",
                },
                success: (result) => ({
                    title: "Settings updated",
                    description: result.message,
                }),
                error: {
                    title: "Save failed",
                    description: "The system settings could not be saved.",
                },
            });
            emitSystemSettingsUpdated(response.data);
            router.reload({ only: ["clockWidget", "systemSettings", "settings", "timezoneOptions", "activity"] });
        } catch (submitError: any) {
            if (submitError?.response?.status === 422) {
                setErrors(submitError.response.data.errors || {});
                toast.error("Validation failed", { description: "Please review the required settings fields." });
            } else {
                setFormError("Unable to save the settings right now.");
            }
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <ManagementWorkspaceShell title="System Settings" description="Configure the organization profile and the system timezone used by the attendance module." eyebrow="System management" breadcrumb={["System", "Settings"]} contentClassName="py-4 md:py-6">
            <form onSubmit={submit} className="flex min-h-[calc(100vh-10rem)] flex-1 flex-col overflow-hidden rounded-[2rem] border border-white/10 bg-white/5 shadow-2xl backdrop-blur-xl">
                <div className="border-b border-white/10 bg-slate-950/80 px-5 py-4 backdrop-blur-xl md:px-6"><div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between"><div><h2 className="text-xl font-semibold text-white">System Settings</h2><p className="mt-1 text-sm text-slate-400">Update the company profile and timezone source for attendance timestamps.</p></div><Button type="button" variant="outline" onClick={() => router.visit('/')} className="h-11 rounded-2xl border-white/10 bg-white/5 text-white hover:bg-white/10 hover:text-white"><ArrowLeft className="h-4 w-4" />Back to dashboard</Button></div></div>
                <div className="app-scrollbar flex-1 overflow-y-auto px-5 py-5 md:px-6 md:py-6">{formError ? <div className="mb-5 rounded-2xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-200">{formError}</div> : null}<div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]"><section className="rounded-3xl border border-white/10 bg-slate-950/40 p-5"><p className="text-sm font-medium uppercase tracking-[0.24em] text-emerald-300">System defaults</p><div className="mt-5 grid gap-4 md:grid-cols-2"><Field label="System Timezone" required error={errors.timezone?.[0]} icon={Globe2}><Select value={form.timezone} onValueChange={(value) => setField('timezone', value)}><SelectTrigger className="bg-white/5"><SelectValue placeholder="Select timezone">{timezoneMap[form.timezone] ?? form.timezone}</SelectValue></SelectTrigger><SelectContent>{timezoneOptions.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent></Select></Field><Field label="Company Name" required error={errors.company_name?.[0]} icon={Building2}><Input value={form.company_name} onChange={(event) => setField('company_name', event.target.value)} className="h-11 rounded-2xl border-white/10 bg-white/5 text-white" /></Field><Field label="Company Email" required error={errors.company_email?.[0]} icon={Mail}><Input type="email" value={form.company_email} onChange={(event) => setField('company_email', event.target.value)} className="h-11 rounded-2xl border-white/10 bg-white/5 text-white" /></Field><Field label="Company Phone Number" required error={errors.company_phone?.[0]} icon={Phone}><Input value={form.company_phone} onChange={(event) => setField('company_phone', event.target.value)} className="h-11 rounded-2xl border-white/10 bg-white/5 text-white" /></Field><Field label="Company Address" required error={errors.company_address?.[0]} icon={MapPin} className="md:col-span-2"><textarea value={form.company_address} onChange={(event) => setField('company_address', event.target.value)} rows={5} className="app-scrollbar min-h-28 w-full rounded-2xl border border-white/10 bg-white/5 px-3 py-3 text-sm text-white outline-none transition focus:border-emerald-400/40 focus:ring-1 focus:ring-emerald-400/40" /></Field><Field label="Holiday Pay Rules (JSON)" error={errors.holiday_pay_rules?.[0]} className="md:col-span-2"><textarea value={holidayPayRulesText} onChange={(event) => { setHolidayPayRulesText(event.target.value); setErrors((current) => ({ ...current, holiday_pay_rules: [] })); }} rows={18} className="app-scrollbar min-h-56 w-full rounded-2xl border border-white/10 bg-white/5 px-3 py-3 font-mono text-xs text-white outline-none transition focus:border-emerald-400/40 focus:ring-1 focus:ring-emerald-400/40" /></Field></div></section><section className="rounded-3xl border border-white/10 bg-sky-500/10 p-5"><p className="text-sm font-medium uppercase tracking-[0.24em] text-sky-300">Attendance impact</p><ul className="mt-4 space-y-3 text-sm text-slate-300"><li>The selected timezone is stored and used dynamically for clock-in and clock-out timestamps.</li><li>Employees can only complete one attendance cycle per system-local day.</li><li>The holiday pay rules JSON controls worked and unworked holiday multipliers, holiday overtime, rest-day holiday premiums, and the salary divisor used to derive a daily rate.</li><li>Regular holiday defaults use a 200% worked multiplier and special non-working holiday defaults use a 130% worked multiplier, both of which can be adjusted here later without code changes.</li></ul></section></div></div>
                <div className="sticky bottom-0 z-20 border-t border-white/10 bg-slate-950/85 px-5 py-4 backdrop-blur-xl md:px-6"><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><p className="text-sm text-slate-400">Review the company details and timezone, then save the settings.</p><div className="flex items-center gap-3"><Button type="button" variant="outline" onClick={() => router.visit('/')} className="h-11 rounded-2xl border-white/10 bg-white/5 text-white hover:bg-white/10 hover:text-white">Cancel</Button><Button type="submit" disabled={submitting} className="h-11 rounded-2xl bg-emerald-500 px-6 text-white hover:bg-emerald-400">{submitting ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{submitting ? 'Saving...' : 'Save Settings'}</Button></div></div></div>
            </form>
        </ManagementWorkspaceShell>
    );
}

function Field({ label, required, error, children, icon: Icon, className = "" }: { label: string; required?: boolean; error?: string; children: React.ReactNode; icon?: any; className?: string; }) {
    return <label className={`grid gap-2 text-sm text-slate-300 ${className}`}><span className="flex items-center gap-2 font-medium text-slate-200">{Icon ? <Icon className="h-4 w-4 text-emerald-300" /> : null}{label}{required ? <span className="ml-1 text-rose-300">*</span> : null}</span>{children}{error ? <span className="text-xs text-rose-300">{error}</span> : null}</label>;
}
