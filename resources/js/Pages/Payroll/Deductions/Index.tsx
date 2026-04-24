// @ts-nocheck
import { Head } from "@inertiajs/react";
import { Calculator, Save } from "lucide-react";
import { useState } from "react";

import { Button } from "@/Components/ui/button";
import { toast } from "@/lib/toast";
import { ManagementWorkspaceShell, SectionCard } from "@/Pages/HRIS/shared";
import { updatePayrollDeduction } from "@/services/payroll";

export default function PayrollDeductionsIndex({ deductions = [] }) {
    const [items, setItems] = useState(deductions);
    const [savingId, setSavingId] = useState<number | null>(null);

    async function handleSave(item) {
        try {
            setSavingId(item.id);

            await updatePayrollDeduction(item.id, {
                name: item.name,
                category: item.category,
                calculation_type: item.calculation_type,
                is_active: Boolean(item.is_active),
                sort_order: Number(item.sort_order ?? 0),
                rules: parseRules(item.rules_text ?? JSON.stringify(item.rules, null, 2)),
            });

            setItems((current) =>
                current.map((entry) =>
                    entry.id === item.id
                        ? {
                              ...entry,
                              rules: parseRules(item.rules_text ?? JSON.stringify(item.rules, null, 2)),
                              rules_text: item.rules_text ?? JSON.stringify(item.rules, null, 2),
                          }
                        : entry,
                ),
            );

            toast.success("Deduction rule saved", {
                description: `${item.name} is ready for the next payroll run.`,
            });
        } catch (error) {
            toast.error("Unable to save deduction rule", {
                description:
                    error?.response?.data?.message ||
                    "Please make sure the rules JSON is valid.",
            });
        } finally {
            setSavingId(null);
        }
    }

    return (
        <ManagementWorkspaceShell
            title="Deductions"
            description="Maintain config-driven Philippine payroll deductions. The seeded rules are editable so future rate or bracket updates do not require code changes."
            eyebrow="Payroll workspace"
            breadcrumb={["Payroll", "Deductions"]}
        >
            <Head title="Payroll Deductions" />

            <section className="grid gap-4 md:grid-cols-3">
                <SectionCard>
                    <p className="text-sm text-slate-400">Mandatory deductions</p>
                    <p className="mt-3 text-3xl font-semibold text-slate-950 dark:text-white">
                        {items.length}
                    </p>
                </SectionCard>
                <SectionCard>
                    <p className="text-sm text-slate-400">Active rules</p>
                    <p className="mt-3 text-3xl font-semibold text-slate-950 dark:text-white">
                        {items.filter((item) => item.is_active).length}
                    </p>
                </SectionCard>
                <SectionCard>
                    <p className="text-sm text-slate-400">Approach</p>
                    <p className="mt-3 text-lg font-semibold text-slate-950 dark:text-white">
                        Config-driven
                    </p>
                </SectionCard>
            </section>

            <section className="space-y-6">
                {items.map((item) => (
                    <SectionCard key={item.id}>
                        <div className="flex items-start justify-between gap-4">
                            <div>
                                <p className="text-sm font-medium uppercase tracking-[0.24em] text-emerald-600 dark:text-emerald-300">
                                    {item.code}
                                </p>
                                <h2 className="mt-2 text-2xl font-semibold text-slate-950 dark:text-white">
                                    {item.name}
                                </h2>
                                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                                    Calculation type: {item.calculation_type}
                                </p>
                            </div>
                            <div className="rounded-2xl border border-emerald-300/30 bg-emerald-500/10 p-3 text-emerald-700 dark:text-emerald-200">
                                <Calculator className="h-5 w-5" />
                            </div>
                        </div>

                        <div className="mt-6 grid gap-4 md:grid-cols-4">
                            <Field label="Name">
                                <input
                                    value={item.name}
                                    onChange={(event) =>
                                        setItems((current) =>
                                            current.map((entry) =>
                                                entry.id === item.id
                                                    ? { ...entry, name: event.target.value }
                                                    : entry,
                                            ),
                                        )
                                    }
                                    className="h-11 rounded-2xl border border-slate-200/70 bg-white px-3 text-sm outline-none dark:border-white/10 dark:bg-white/5"
                                />
                            </Field>
                            <Field label="Category">
                                <input
                                    value={item.category}
                                    onChange={(event) =>
                                        setItems((current) =>
                                            current.map((entry) =>
                                                entry.id === item.id
                                                    ? { ...entry, category: event.target.value }
                                                    : entry,
                                            ),
                                        )
                                    }
                                    className="h-11 rounded-2xl border border-slate-200/70 bg-white px-3 text-sm outline-none dark:border-white/10 dark:bg-white/5"
                                />
                            </Field>
                            <Field label="Sort order">
                                <input
                                    type="number"
                                    value={item.sort_order}
                                    onChange={(event) =>
                                        setItems((current) =>
                                            current.map((entry) =>
                                                entry.id === item.id
                                                    ? { ...entry, sort_order: Number(event.target.value) }
                                                    : entry,
                                            ),
                                        )
                                    }
                                    className="h-11 rounded-2xl border border-slate-200/70 bg-white px-3 text-sm outline-none dark:border-white/10 dark:bg-white/5"
                                />
                            </Field>
                            <label className="grid gap-2 text-sm text-slate-700 dark:text-slate-300">
                                <span>Active</span>
                                <button
                                    type="button"
                                    onClick={() =>
                                        setItems((current) =>
                                            current.map((entry) =>
                                                entry.id === item.id
                                                    ? { ...entry, is_active: !entry.is_active }
                                                    : entry,
                                            ),
                                        )
                                    }
                                    className={`h-11 rounded-2xl border px-3 text-left text-sm ${
                                        item.is_active
                                            ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200"
                                            : "border-slate-200/70 bg-white text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                                    }`}
                                >
                                    {item.is_active ? "Enabled" : "Disabled"}
                                </button>
                            </label>
                        </div>

                        <div className="mt-6 grid gap-2">
                            <label className="text-sm text-slate-700 dark:text-slate-300">Rules JSON</label>
                            <textarea
                                value={item.rules_text ?? JSON.stringify(item.rules, null, 2)}
                                onChange={(event) =>
                                    setItems((current) =>
                                        current.map((entry) =>
                                            entry.id === item.id
                                                ? { ...entry, rules_text: event.target.value }
                                                : entry,
                                        ),
                                    )
                                }
                                rows={18}
                                className="app-scrollbar min-h-64 rounded-2xl border border-slate-200/70 bg-white px-3 py-3 font-mono text-xs outline-none dark:border-white/10 dark:bg-white/5"
                            />
                        </div>

                        <div className="mt-4 flex justify-end">
                            <Button
                                type="button"
                                onClick={() => void handleSave(item)}
                                disabled={savingId === item.id}
                                className="h-11 rounded-2xl bg-emerald-500 px-5 text-white hover:bg-emerald-400"
                            >
                                <Save className="h-4 w-4" />
                                {savingId === item.id ? "Saving..." : "Save Rule"}
                            </Button>
                        </div>
                    </SectionCard>
                ))}
            </section>
        </ManagementWorkspaceShell>
    );
}

function Field({ label, children }) {
    return (
        <label className="grid gap-2 text-sm text-slate-700 dark:text-slate-300">
            <span>{label}</span>
            {children}
        </label>
    );
}

function parseRules(value: string) {
    return JSON.parse(value);
}
