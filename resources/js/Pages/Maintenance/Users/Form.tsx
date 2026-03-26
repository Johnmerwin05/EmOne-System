// @ts-nocheck
import { router } from "@inertiajs/react";
import { ArrowLeft, LoaderCircle, Save } from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";

import { Button } from "@/Components/ui/button";
import { Input } from "@/Components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/Components/ui/radio-group";
import { invalidateListCache } from "@/lib/list-cache";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/Components/ui/select";
import { toast } from "@/lib/toast";
import { generateUsernameSuggestionsFromName } from "@/lib/account-identity";
import type { UsernameAvailabilityState } from "@/lib/account-identity";
import { ManagementWorkspaceShell } from "@/Pages/HRIS/shared";
import { fetchEmployee, fetchEmployees } from "@/services/employees";
import { fetchRoles } from "@/services/roles";
import {
    checkUsernameAvailability,
    createUser,
    updateUser,
} from "@/services/users";
import type { Employee } from "@/types/employee";
import type { UserFormValues } from "@/types/managed-user";
import type { Role } from "@/types/role";

type UserFormProps = {
    mode: "create" | "edit";
    user: (UserFormValues & { id?: number }) | null;
};

const NO_EMPLOYEE_VALUE = "__no_employee__";
const emptyForm: UserFormValues = {
    name: "",
    username: "",
    email_source: "custom",
    email: "",
    password: "",
    password_confirmation: "",
    role_id: "",
    employee_id: "",
};

export default function UserFormPage({ mode, user }: UserFormProps) {
    const isEdit = mode === "edit";
    const [form, setForm] = useState({ ...emptyForm, ...user });
    const [roles, setRoles] = useState<Role[]>([]);
    const [employees, setEmployees] = useState<Employee[]>([]);
    const [employeeSearch, setEmployeeSearch] = useState("");
    const [loadingRoles, setLoadingRoles] = useState(true);
    const [loadingEmployees, setLoadingEmployees] = useState(false);
    const [usernameState, setUsernameState] =
        useState<UsernameAvailabilityState>("idle");
    const [errors, setErrors] = useState<Record<string, string[]>>({});
    const [formError, setFormError] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const title = useMemo(
        () => (isEdit ? "Edit User" : "Create User"),
        [isEdit],
    );

    const selectedEmployee = useMemo(
        () =>
            employees.find(
                (employee) => String(employee.id) === form.employee_id,
            ) ?? null,
        [employees, form.employee_id],
    );
    const usernameSuggestions = useMemo(
        () =>
            generateUsernameSuggestionsFromName(
                selectedEmployee?.full_name || form.name,
            ),
        [selectedEmployee?.full_name, form.name],
    );

    useEffect(() => {
        void loadRoles();
    }, []);

    useEffect(() => {
        const nextForm = { ...emptyForm, ...user };
        setForm(nextForm);
        setEmployeeSearch("");
        setErrors({});
        setFormError("");
        setSubmitting(false);
        setUsernameState("idle");
        void loadEmployees("", nextForm.employee_id);
    }, [user, mode]);

    useEffect(() => {
        const timeout = window.setTimeout(() => {
            void loadEmployees(employeeSearch);
        }, 250);

        return () => window.clearTimeout(timeout);
    }, [employeeSearch]);

    useEffect(() => {
        void loadEmployees("");
    }, []);

    useEffect(() => {
        if (form.email_source === "employee" && selectedEmployee) {
            setForm((current) => ({
                ...current,
                email: selectedEmployee.email,
            }));
        }
    }, [selectedEmployee?.email, form.email_source]);

    useEffect(() => {
        const username = form.username.trim();
        if (username.length < 3) {
            setUsernameState("idle");
            return;
        }

        const timeout = window.setTimeout(async () => {
            try {
                setUsernameState("checking");
                const response = await checkUsernameAvailability(
                    username,
                    user?.id,
                );
                setUsernameState(response.available ? "available" : "taken");
            } catch {
                setUsernameState("idle");
            }
        }, 300);

        return () => window.clearTimeout(timeout);
    }, [form.username, user?.id]);

    const mergeEmployees = (
        items: Employee[],
        nextEmployee?: Employee | null,
    ) => {
        const map = new Map<number, Employee>();
        items.forEach((item) => map.set(item.id, item));
        if (nextEmployee) map.set(nextEmployee.id, nextEmployee);
        return Array.from(map.values()).sort((left, right) =>
            left.full_name.localeCompare(right.full_name),
        );
    };

    const loadRoles = async () => {
        try {
            setLoadingRoles(true);
            const response = await fetchRoles({
                search: "",
                page: 1,
                per_page: 100,
            });
            setRoles(response.data);
        } catch {
            setFormError("Unable to load roles right now.");
        } finally {
            setLoadingRoles(false);
        }
    };

    const loadEmployees = async (
        searchValue: string,
        employeeId = form.employee_id,
    ) => {
        try {
            setLoadingEmployees(true);
            const response = await fetchEmployees({
                search: searchValue,
                department: "",
                section: "",
                page: 1,
                per_page: 50,
            });
            let currentEmployee = null;
            if (employeeId) {
                try {
                    const employeeResponse = await fetchEmployee(
                        Number(employeeId),
                    );
                    currentEmployee = employeeResponse.data;
                } catch {
                    currentEmployee = null;
                }
            }
            setEmployees(mergeEmployees(response.data, currentEmployee));
        } catch {
            setFormError(
                (current) => current || "Unable to load employees right now.",
            );
        } finally {
            setLoadingEmployees(false);
        }
    };

    const setField = (key: keyof UserFormValues, value: string) => {
        setForm((current) => ({ ...current, [key]: value }));
        setErrors((current) => ({ ...current, [key]: [] }));
    };

    const handleEmployeeChange = (value: string) => {
        const nextValue = value === NO_EMPLOYEE_VALUE ? "" : value;
        const nextEmployee =
            employees.find((employee) => String(employee.id) === nextValue) ??
            null;

        setForm((current) => ({
            ...current,
            employee_id: nextValue,
            email:
                current.email_source === "employee" && nextEmployee
                    ? nextEmployee.email
                    : current.email,
        }));
        setErrors((current) => ({ ...current, employee_id: [], email: [] }));
    };

    const handleEmailSourceChange = (value: "employee" | "custom") => {
        setForm((current) => ({
            ...current,
            email_source: value,
            email:
                value === "employee" && selectedEmployee
                    ? selectedEmployee.email
                    : current.email,
        }));
        setErrors((current) => ({ ...current, email_source: [], email: [] }));
    };

    const applySuggestion = (suggestion: string) =>
        setField("username", suggestion);

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setSubmitting(true);
        setErrors({});
        setFormError("");

        if (
            form.password !== "" &&
            form.password !== form.password_confirmation
        ) {
            setErrors({
                password_confirmation: [
                    "The password confirmation does not match.",
                ],
            });
            setSubmitting(false);
            toast.error("Validation failed", {
                description: "Password and confirm password must match.",
            });
            return;
        }

        try {
            const payload = {
                ...form,
                email:
                    form.email_source === "employee" && selectedEmployee
                        ? selectedEmployee.email
                        : form.email,
                employee_id:
                    form.employee_id === NO_EMPLOYEE_VALUE
                        ? ""
                        : form.employee_id,
            };

            if (isEdit && user?.id) {
                await toast.promise(updateUser(user.id, payload), {
                    loading: {
                        title: "Saving user",
                        description: "Updating the EmOne account.",
                    },
                    success: {
                        title: "User updated",
                        description: "The EmOne account was saved.",
                    },
                    error: {
                        title: "Save failed",
                        description: "The user could not be saved.",
                    },
                });
            } else {
                await toast.promise(createUser(payload), {
                    loading: {
                        title: "Creating user",
                        description: "Provisioning the EmOne account.",
                    },
                    success: {
                        title: "User created",
                        description: "The EmOne account is ready for login.",
                    },
                    error: {
                        title: "Save failed",
                        description: "The user could not be saved.",
                    },
                });
            }

            invalidateListCache("users");
            router.visit("/maintenance/users");
        } catch (submitError: any) {
            if (submitError?.response?.status === 422) {
                setErrors(submitError.response.data.errors || {});
                toast.error("Validation failed", {
                    description: "Please review the user fields.",
                });
            } else {
                setFormError("Unable to save the user right now.");
            }
        } finally {
            setSubmitting(false);
        }
    };

    const usernameHint =
        usernameState === "checking"
            ? "Checking username..."
            : usernameState === "available"
              ? "Username available"
              : usernameState === "taken"
                ? "Username already taken"
                : "Use a unique username for login.";
    const usernameHintTone =
        usernameState === "available"
            ? "text-emerald-300"
            : usernameState === "taken"
              ? "text-rose-300"
              : "text-slate-400";

    return (
        <ManagementWorkspaceShell
            title={title}
            description="Create or update EmOne accounts, role assignments, and employee links from a dedicated page."
            eyebrow="System management"
            breadcrumb={["System", "Users", isEdit ? "Edit" : "Create"]}
            contentClassName="py-4 md:py-6"
        >
            <form
                onSubmit={submit}
                className="flex min-h-[calc(100vh-10rem)] flex-1 flex-col overflow-hidden rounded-[2rem] border border-white/10 bg-white/5 shadow-2xl backdrop-blur-xl"
            >
                <div className="px-5 py-4 border-b border-white/10 bg-slate-950/80 backdrop-blur-xl md:px-6">
                    <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                        <div>
                            <h2 className="text-xl font-semibold text-white">
                                {title}
                            </h2>
                            <p className="mt-1 text-sm text-slate-400">
                                Assign a role, credentials, and optionally link
                                the account to an employee record.
                            </p>
                        </div>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => router.visit("/maintenance/users")}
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
                    <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
                        <section className="p-5 border rounded-3xl border-white/10 bg-slate-950/40">
                            <p className="text-sm font-medium uppercase mb-5 tracking-[0.24em] text-emerald-300">
                                Account details
                            </p>
                            <Field label="Email Source" required>
                                <RadioGroup
                                    value={form.email_source}
                                    onValueChange={handleEmailSourceChange}
                                    name="email_source"
                                >
                                    <RadioGroupItem
                                        value="employee"
                                        id="user-email-employee"
                                    >
                                        <p className="font-medium text-slate-100">
                                            Use employee identity email
                                        </p>
                                        <p className="mt-1 text-xs text-slate-400">
                                            Auto-fill from the linked employee.
                                        </p>
                                    </RadioGroupItem>
                                    <RadioGroupItem
                                        value="custom"
                                        id="user-email-custom"
                                    >
                                        <p className="font-medium text-slate-100">
                                            Use custom account email
                                        </p>
                                        <p className="mt-1 text-xs text-slate-400">
                                            Set a different login email for this
                                            account.
                                        </p>
                                    </RadioGroupItem>
                                </RadioGroup>
                            </Field>
                            <div className="grid gap-4 mt-5 md:grid-cols-2">
                                <Field
                                    label="Name"
                                    required
                                    error={errors.name?.[0]}
                                >
                                    <Input
                                        value={form.name}
                                        onChange={(event) =>
                                            setField("name", event.target.value)
                                        }
                                        className="text-white h-11 rounded-2xl border-white/10 bg-white/5"
                                    />
                                </Field>
                                <Field
                                    label="Username"
                                    required
                                    error={errors.username?.[0]}
                                >
                                    <div className="space-y-2">
                                        <Input
                                            value={form.username}
                                            onChange={(event) =>
                                                setField(
                                                    "username",
                                                    event.target.value,
                                                )
                                            }
                                            className="text-white h-11 rounded-2xl border-white/10 bg-white/5"
                                        />
                                        <p
                                            className={`text-xs ${usernameHintTone}`}
                                        >
                                            {usernameHint}
                                        </p>
                                    </div>
                                </Field>
                            </div>
                            {usernameSuggestions.length > 0 ? (
                                <div className="flex flex-wrap gap-2 mt-4">
                                    <span className="text-xs uppercase tracking-[0.2em] text-slate-500">
                                        Suggestions
                                    </span>
                                    {usernameSuggestions.map((suggestion) => (
                                        <button
                                            key={suggestion}
                                            type="button"
                                            onClick={() =>
                                                applySuggestion(suggestion)
                                            }
                                            className="px-3 py-1 text-xs transition border rounded-full border-white/10 bg-white/5 text-slate-200 hover:border-emerald-400/30 hover:bg-emerald-400/10 hover:text-white"
                                        >
                                            {suggestion}
                                        </button>
                                    ))}
                                </div>
                            ) : null}
                            <div className="grid gap-4 mt-4 md:grid-cols-2">
                                <Field
                                    label="Email"
                                    required
                                    error={errors.email?.[0]}
                                >
                                    <Input
                                        type="email"
                                        value={
                                            form.email_source === "employee" &&
                                            selectedEmployee
                                                ? selectedEmployee.email
                                                : form.email
                                        }
                                        onChange={(event) =>
                                            setField(
                                                "email",
                                                event.target.value,
                                            )
                                        }
                                        disabled={
                                            form.email_source === "employee" &&
                                            !!selectedEmployee
                                        }
                                        className="text-white h-11 rounded-2xl border-white/10 bg-white/5 disabled:opacity-70"
                                    />
                                </Field>
                                <Field
                                    label="Role"
                                    required
                                    error={errors.role_id?.[0]}
                                >
                                    <Select
                                        value={form.role_id || undefined}
                                        onValueChange={(value) =>
                                            setField("role_id", value)
                                        }
                                    >
                                        <SelectTrigger>
                                            <SelectValue
                                                placeholder={
                                                    loadingRoles
                                                        ? "Loading roles..."
                                                        : "Select role"
                                                }
                                            />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {roles.map((role) => (
                                                <SelectItem
                                                    key={role.id}
                                                    value={String(role.id)}
                                                >
                                                    {role.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </Field>
                                <Field
                                    label={isEdit ? "New Password" : "Password"}
                                    required={!isEdit}
                                    error={errors.password?.[0]}
                                >
                                    <Input
                                        type="password"
                                        value={form.password}
                                        onChange={(event) =>
                                            setField(
                                                "password",
                                                event.target.value,
                                            )
                                        }
                                        placeholder={
                                            isEdit
                                                ? "Leave blank to keep current password"
                                                : "Enter password"
                                        }
                                        className="text-white h-11 rounded-2xl border-white/10 bg-white/5"
                                    />
                                </Field>
                                <Field
                                    label="Confirm Password"
                                    required={!isEdit || form.password !== ""}
                                    error={errors.password_confirmation?.[0]}
                                >
                                    <Input
                                        type="password"
                                        value={form.password_confirmation}
                                        onChange={(event) =>
                                            setField(
                                                "password_confirmation",
                                                event.target.value,
                                            )
                                        }
                                        placeholder="Re-enter password"
                                        className="text-white h-11 rounded-2xl border-white/10 bg-white/5"
                                    />
                                </Field>
                            </div>
                        </section>
                        <section className="p-5 border rounded-3xl border-white/10 bg-sky-500/10">
                            <p className="text-sm font-medium uppercase tracking-[0.24em] text-sky-300">
                                Employee link
                            </p>
                            <div className="grid gap-4 mt-4">
                                <Field label="Search employee">
                                    <Input
                                        value={employeeSearch}
                                        onChange={(event) =>
                                            setEmployeeSearch(
                                                event.target.value,
                                            )
                                        }
                                        placeholder="Search by employee code or name"
                                        className="text-white h-11 rounded-2xl border-white/10 bg-white/5 placeholder:text-slate-500"
                                    />
                                </Field>
                                <Field
                                    label="Employee"
                                    error={errors.employee_id?.[0]}
                                >
                                    <Select
                                        value={form.employee_id || undefined}
                                        onValueChange={handleEmployeeChange}
                                    >
                                        <SelectTrigger>
                                            <SelectValue
                                                placeholder={
                                                    loadingEmployees
                                                        ? "Loading employees..."
                                                        : "Select employee"
                                                }
                                            />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem
                                                value={NO_EMPLOYEE_VALUE}
                                            >
                                                No employee link
                                            </SelectItem>
                                            {employees.map((employee) => (
                                                <SelectItem
                                                    key={employee.id}
                                                    value={String(employee.id)}
                                                >
                                                    {employee.employee_code} �{" "}
                                                    {employee.full_name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </Field>
                                <ul className="space-y-3 text-sm text-slate-300">
                                    <li>
                                        Linking a user to an employee ties the
                                        account to the HRIS record.
                                    </li>
                                    <li>
                                        Users can log in using the saved
                                        username or email and password.
                                    </li>
                                    <li>
                                        Employee email can drive the account
                                        email through the selector above.
                                    </li>
                                </ul>
                            </div>
                        </section>
                    </div>
                </div>
                <div className="sticky bottom-0 z-20 px-5 py-4 border-t border-white/10 bg-slate-950/85 backdrop-blur-xl md:px-6">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-sm text-slate-400">
                            Review the account details, then save the user.
                        </p>
                        <div className="flex items-center gap-3">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() =>
                                    router.visit("/maintenance/users")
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
                                      : "Create User"}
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
