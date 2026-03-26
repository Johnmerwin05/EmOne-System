// @ts-nocheck
import { router } from "@inertiajs/react";
import { ArrowLeft, LoaderCircle, Save } from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";

import { Button } from "@/Components/ui/button";
import { DatePicker } from "@/Components/ui/date-picker";
import { Input } from "@/Components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/Components/ui/radio-group";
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
import { fetchDepartments } from "@/services/departments";
import { createEmployee, updateEmployee } from "@/services/employees";
import { fetchPositions } from "@/services/positions";
import { fetchRoles } from "@/services/roles";
import { fetchSections } from "@/services/sections";
import { checkUsernameAvailability } from "@/services/users";
import type { Department } from "@/types/department";
import type { EmployeeFormValues, EmployeePayload } from "@/types/employee";
import type { Position } from "@/types/position";
import type { Role } from "@/types/role";
import type { Section } from "@/types/section";

import { invalidateEmployeeListCache } from "./cache";
import {
    EMPLOYMENT_STATUSES,
    EmployeeWorkspaceShell,
    buildEmployeeForm,
} from "./shared";

const NO_SECTION_VALUE = "__no_section__";

type EmployeeFormProps = {
    mode: "create" | "edit";
    employee: (EmployeeFormValues & { id?: number }) | null;
};

export default function EmployeeFormPage({
    mode,
    employee,
}: EmployeeFormProps) {
    const isEdit = mode === "edit";
    const [form, setForm] = useState(buildEmployeeForm(employee));
    const [departmentOptions, setDepartmentOptions] = useState<Department[]>(
        [],
    );
    const [sectionOptions, setSectionOptions] = useState<Section[]>([]);
    const [positionOptions, setPositionOptions] = useState<Position[]>([]);
    const [roleOptions, setRoleOptions] = useState<Role[]>([]);
    const [optionsLoading, setOptionsLoading] = useState(true);
    const [sectionsLoading, setSectionsLoading] = useState(false);
    const [positionsLoading, setPositionsLoading] = useState(false);
    const [rolesLoading, setRolesLoading] = useState(true);
    const [usernameState, setUsernameState] =
        useState<UsernameAvailabilityState>("idle");
    const [errors, setErrors] = useState<Record<string, string[]>>({});
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState("");

    useEffect(() => {
        setForm(buildEmployeeForm(employee));
        setErrors({});
        setFormError("");
        setSubmitting(false);
        setUsernameState("idle");
    }, [employee, mode]);

    const title = useMemo(
        () => (isEdit ? "Edit Employee" : "Create Employee"),
        [isEdit],
    );
    const description = useMemo(
        () =>
            isEdit
                ? "Update employee details and manage the linked EmOne account from a dedicated page with sticky actions."
                : "Capture a new employee record and optionally provision an EmOne account in one pass.",
        [isEdit],
    );

    const selectedDepartment = useMemo(
        () =>
            departmentOptions.find(
                (department) => department.department_name === form.department,
            ) ?? null,
        [departmentOptions, form.department],
    );
    const selectedSection = useMemo(
        () =>
            sectionOptions.find(
                (section) => section.section_name === form.section,
            ) ?? null,
        [sectionOptions, form.section],
    );
    const usernameSuggestions = useMemo(
        () =>
            generateUsernameSuggestionsFromName(
                [form.first_name, form.middle_name, form.last_name]
                    .filter(Boolean)
                    .join(" "),
            ),
        [form.first_name, form.middle_name, form.last_name],
    );

    useEffect(() => {
        void loadDepartments();
        void loadRoles();
    }, []);

    useEffect(() => {
        if (form.account_email_source === "employee") {
            setForm((current) => ({
                ...current,
                account_email: current.email,
            }));
        }
    }, [form.email, form.account_email_source]);

    useEffect(() => {
        if (!form.create_account) {
            setUsernameState("idle");
            return;
        }

        const username = form.account_username.trim();
        if (username.length < 3) {
            setUsernameState("idle");
            return;
        }

        const timeout = window.setTimeout(async () => {
            try {
                setUsernameState("checking");
                const response = await checkUsernameAvailability(
                    username,
                    form.account_user_id
                        ? Number(form.account_user_id)
                        : undefined,
                );
                setUsernameState(response.available ? "available" : "taken");
            } catch {
                setUsernameState("idle");
            }
        }, 300);

        return () => window.clearTimeout(timeout);
    }, [form.account_username, form.create_account]);

    useEffect(() => {
        if (!selectedDepartment) {
            setSectionOptions([]);
            setPositionOptions([]);
            return;
        }

        let isActive = true;

        const loadSectionsForDepartment = async () => {
            try {
                setSectionsLoading(true);
                const response = await fetchSections({
                    search: "",
                    department_id: String(selectedDepartment.id),
                    page: 1,
                    per_page: 200,
                });
                if (isActive) setSectionOptions(response.data);
            } catch {
                if (isActive)
                    setFormError(
                        (current) =>
                            current ||
                            "Unable to load section options right now.",
                    );
            } finally {
                if (isActive) setSectionsLoading(false);
            }
        };

        void loadSectionsForDepartment();
        return () => {
            isActive = false;
        };
    }, [selectedDepartment?.id]);

    useEffect(() => {
        if (!selectedDepartment || !selectedSection) {
            setPositionOptions([]);
            return;
        }

        let isActive = true;

        const loadPositionsForSection = async () => {
            try {
                setPositionsLoading(true);
                const response = await fetchPositions({
                    search: "",
                    department_id: String(selectedDepartment.id),
                    section_id: String(selectedSection.id),
                    page: 1,
                    per_page: 200,
                });
                if (isActive) setPositionOptions(response.data);
            } catch {
                if (isActive)
                    setFormError(
                        (current) =>
                            current ||
                            "Unable to load position options right now.",
                    );
            } finally {
                if (isActive) setPositionsLoading(false);
            }
        };

        void loadPositionsForSection();
        return () => {
            isActive = false;
        };
    }, [selectedDepartment?.id, selectedSection?.id]);

    const loadDepartments = async () => {
        try {
            setOptionsLoading(true);
            const response = await fetchDepartments({
                search: "",
                page: 1,
                per_page: 200,
            });
            setDepartmentOptions(response.data);
        } catch {
            setFormError("Unable to load department options right now.");
        } finally {
            setOptionsLoading(false);
        }
    };

    const loadRoles = async () => {
        try {
            setRolesLoading(true);
            const response = await fetchRoles({
                search: "",
                page: 1,
                per_page: 100,
            });
            setRoleOptions(response.data);
        } catch {
            setFormError(
                (current) =>
                    current || "Unable to load role options right now.",
            );
        } finally {
            setRolesLoading(false);
        }
    };

    const setField = (
        key: keyof EmployeeFormValues,
        value: string | boolean,
    ) => {
        setForm((current) => ({ ...current, [key]: value }));
        setErrors((current) => ({ ...current, [key]: [] }));
    };

    const handleDepartmentChange = (departmentName: string) => {
        setForm((current) => ({
            ...current,
            department: departmentName,
            section: "",
            position: "",
        }));
        setErrors((current) => ({
            ...current,
            department: [],
            section: [],
            position: [],
        }));
    };

    const handleSectionChange = (sectionName: string) => {
        setForm((current) => ({
            ...current,
            section: sectionName,
            position: "",
        }));
        setErrors((current) => ({ ...current, section: [], position: [] }));
    };

    const handleAccountToggle = (checked: boolean) => {
        setForm((current) => ({
            ...current,
            create_account: checked,
            account_email:
                current.account_email_source === "employee"
                    ? current.email
                    : current.account_email,
        }));
        setErrors((current) => ({
            ...current,
            create_account: [],
            account_username: [],
            account_email_source: [],
            account_email: [],
            account_password: [],
            account_password_confirmation: [],
            role_id: [],
        }));
    };

    const handleEmailSourceChange = (value: "employee" | "custom") => {
        setForm((current) => ({
            ...current,
            account_email_source: value,
            account_email:
                value === "employee" ? current.email : current.account_email,
        }));
        setErrors((current) => ({
            ...current,
            account_email_source: [],
            account_email: [],
        }));
    };

    const applySuggestion = (suggestion: string) => {
        setField("account_username", suggestion);
    };

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setSubmitting(true);
        setFormError("");
        setErrors({});

        if (
            form.create_account &&
            form.account_password !== form.account_password_confirmation
        ) {
            setErrors({
                account_password_confirmation: [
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
            const payload: EmployeePayload = {
                ...form,
                account_email:
                    form.account_email_source === "employee"
                        ? form.email
                        : form.account_email,
                salary: form.salary === "" ? null : Number(form.salary),
            };

            if (isEdit && employee?.id) {
                await toast.promise(updateEmployee(employee.id, payload), {
                    loading: {
                        title: "Saving employee",
                        description: "Updating the employee record.",
                    },
                    success: {
                        title: "Employee updated",
                        description:
                            "The employee record was saved successfully.",
                    },
                    error: {
                        title: "Save failed",
                        description: "The employee record could not be saved.",
                    },
                });
            } else {
                await toast.promise(createEmployee(payload), {
                    loading: {
                        title: "Creating employee",
                        description:
                            "Creating the employee record and account details.",
                    },
                    success: {
                        title: "Employee created",
                        description:
                            "The employee record and optional EmOne account were created.",
                    },
                    error: {
                        title: "Save failed",
                        description: "The employee record could not be saved.",
                    },
                });
            }

            invalidateEmployeeListCache();
            router.visit("/hris/employees");
        } catch (submitError: any) {
            if (submitError?.response?.status === 422) {
                setErrors(submitError.response.data.errors || {});
                toast.error("Validation failed", {
                    description:
                        "Please review the highlighted employee fields.",
                });
            } else {
                setFormError("Unable to save the employee right now.");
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
        <EmployeeWorkspaceShell
            title={title}
            description={description}
            breadcrumb={["HRIS", "Employees", isEdit ? "Edit" : "Create"]}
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
                                Complete the employee profile details below.
                            </p>
                        </div>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => router.visit("/hris/employees")}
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
                                    Identity
                                </p>
                                <div className="grid gap-4 mt-5 md:grid-cols-2 xl:grid-cols-3">
                                    <Field
                                        label="Employee Code"
                                        required
                                        error={errors.employee_code?.[0]}
                                    >
                                        <Input
                                            value={form.employee_code}
                                            onChange={(e) =>
                                                setField(
                                                    "employee_code",
                                                    e.target.value,
                                                )
                                            }
                                            className="text-white h-11 rounded-2xl border-white/10 bg-white/5"
                                        />
                                    </Field>
                                    <Field
                                        label="First Name"
                                        required
                                        error={errors.first_name?.[0]}
                                    >
                                        <Input
                                            value={form.first_name}
                                            onChange={(e) =>
                                                setField(
                                                    "first_name",
                                                    e.target.value,
                                                )
                                            }
                                            className="text-white h-11 rounded-2xl border-white/10 bg-white/5"
                                        />
                                    </Field>
                                    <Field
                                        label="Middle Name"
                                        error={errors.middle_name?.[0]}
                                    >
                                        <Input
                                            value={form.middle_name}
                                            onChange={(e) =>
                                                setField(
                                                    "middle_name",
                                                    e.target.value,
                                                )
                                            }
                                            className="text-white h-11 rounded-2xl border-white/10 bg-white/5"
                                        />
                                    </Field>
                                    <Field
                                        label="Last Name"
                                        required
                                        error={errors.last_name?.[0]}
                                    >
                                        <Input
                                            value={form.last_name}
                                            onChange={(e) =>
                                                setField(
                                                    "last_name",
                                                    e.target.value,
                                                )
                                            }
                                            className="text-white h-11 rounded-2xl border-white/10 bg-white/5"
                                        />
                                    </Field>
                                    <Field
                                        label="Email Address"
                                        required
                                        error={errors.email?.[0]}
                                    >
                                        <Input
                                            type="email"
                                            value={form.email}
                                            onChange={(e) =>
                                                setField(
                                                    "email",
                                                    e.target.value,
                                                )
                                            }
                                            className="text-white h-11 rounded-2xl border-white/10 bg-white/5"
                                        />
                                    </Field>
                                    <Field
                                        label="Phone"
                                        error={errors.phone?.[0]}
                                    >
                                        <Input
                                            value={form.phone}
                                            onChange={(e) =>
                                                setField(
                                                    "phone",
                                                    e.target.value,
                                                )
                                            }
                                            className="text-white h-11 rounded-2xl border-white/10 bg-white/5"
                                        />
                                    </Field>
                                </div>
                            </div>
                            <div className="p-5 border rounded-3xl border-white/10 bg-slate-950/40">
                                <p className="text-sm font-medium uppercase tracking-[0.24em] text-sky-300">
                                    Employment details
                                </p>
                                <div className="grid gap-4 mt-5 md:grid-cols-2 xl:grid-cols-3">
                                    <Field
                                        label="Department"
                                        required
                                        error={errors.department?.[0]}
                                    >
                                        <Select
                                            value={form.department || undefined}
                                            onValueChange={
                                                handleDepartmentChange
                                            }
                                        >
                                            <SelectTrigger>
                                                <SelectValue
                                                    placeholder={
                                                        optionsLoading
                                                            ? "Loading departments..."
                                                            : "Select department"
                                                    }
                                                />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {departmentOptions.map(
                                                    (department) => (
                                                        <SelectItem
                                                            key={department.id}
                                                            value={
                                                                department.department_name
                                                            }
                                                        >
                                                            {
                                                                department.department_name
                                                            }
                                                        </SelectItem>
                                                    ),
                                                )}
                                            </SelectContent>
                                        </Select>
                                    </Field>
                                    <Field
                                        label="Section"
                                        error={errors.section?.[0]}
                                    >
                                        <Select
                                            value={form.section || undefined}
                                            onValueChange={(value) =>
                                                handleSectionChange(
                                                    value === NO_SECTION_VALUE
                                                        ? ""
                                                        : value,
                                                )
                                            }
                                            disabled={
                                                !selectedDepartment ||
                                                sectionsLoading
                                            }
                                        >
                                            <SelectTrigger>
                                                <SelectValue
                                                    placeholder={
                                                        !selectedDepartment
                                                            ? "Select department first"
                                                            : sectionsLoading
                                                              ? "Loading sections..."
                                                              : "Select section"
                                                    }
                                                />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem
                                                    value={NO_SECTION_VALUE}
                                                >
                                                    No section
                                                </SelectItem>
                                                {sectionOptions.map(
                                                    (section) => (
                                                        <SelectItem
                                                            key={section.id}
                                                            value={
                                                                section.section_name
                                                            }
                                                        >
                                                            {
                                                                section.section_name
                                                            }
                                                        </SelectItem>
                                                    ),
                                                )}
                                            </SelectContent>
                                        </Select>
                                    </Field>
                                    <Field
                                        label="Position"
                                        required
                                        error={errors.position?.[0]}
                                    >
                                        <Select
                                            value={form.position || undefined}
                                            onValueChange={(value) =>
                                                setField("position", value)
                                            }
                                            disabled={
                                                !selectedSection ||
                                                positionsLoading
                                            }
                                        >
                                            <SelectTrigger>
                                                <SelectValue
                                                    placeholder={
                                                        !selectedSection
                                                            ? "Select section first"
                                                            : positionsLoading
                                                              ? "Loading positions..."
                                                              : "Select position"
                                                    }
                                                />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {positionOptions.map(
                                                    (position) => (
                                                        <SelectItem
                                                            key={position.id}
                                                            value={
                                                                position.position_name
                                                            }
                                                        >
                                                            {
                                                                position.position_name
                                                            }
                                                        </SelectItem>
                                                    ),
                                                )}
                                            </SelectContent>
                                        </Select>
                                    </Field>
                                    <Field
                                        label="Employment Status"
                                        required
                                        error={errors.employment_status?.[0]}
                                    >
                                        <Select
                                            value={form.employment_status}
                                            onValueChange={(value) =>
                                                setField(
                                                    "employment_status",
                                                    value,
                                                )
                                            }
                                        >
                                            <SelectTrigger>
                                                <SelectValue placeholder="Select status" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {EMPLOYMENT_STATUSES.map(
                                                    (item) => (
                                                        <SelectItem
                                                            key={item.value}
                                                            value={item.value}
                                                        >
                                                            {item.label}
                                                        </SelectItem>
                                                    ),
                                                )}
                                            </SelectContent>
                                        </Select>
                                    </Field>
                                    <Field
                                        label="Hire Date"
                                        required
                                        error={errors.hire_date?.[0]}
                                    >
                                        <DatePicker
                                            value={form.hire_date}
                                            onChange={(value) =>
                                                setField("hire_date", value)
                                            }
                                            className="rounded-2xl"
                                        />
                                    </Field>
                                    <Field
                                        label="Standard Timezone"
                                        required
                                        error={errors.standard_timezone?.[0]}
                                    >
                                        <Input
                                            value={form.standard_timezone}
                                            onChange={(e) =>
                                                setField(
                                                    "standard_timezone",
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="America/New_York"
                                            className="text-white h-11 rounded-2xl border-white/10 bg-white/5"
                                        />
                                    </Field>
                                    <Field
                                        label="Salary"
                                        error={errors.salary?.[0]}
                                    >
                                        <Input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            value={form.salary}
                                            onChange={(e) =>
                                                setField(
                                                    "salary",
                                                    e.target.value,
                                                )
                                            }
                                            className="text-white h-11 rounded-2xl border-white/10 bg-white/5"
                                        />
                                    </Field>
                                </div>
                            </div>
                            <div className="p-5 border rounded-3xl border-white/10 bg-slate-950/40">
                                <div className="flex items-start justify-between gap-4">
                                    <div>
                                        <p className="text-sm font-medium uppercase tracking-[0.24em] text-violet-300">
                                            EmOne account
                                        </p>
                                        <p className="mt-2 text-sm text-slate-400">
                                            Create or manage the login account
                                            linked to this employee record.
                                        </p>
                                    </div>
                                    <label className="inline-flex items-center gap-3 px-4 py-2 text-sm border rounded-2xl border-white/10 bg-white/5 text-slate-200">
                                        <input
                                            type="checkbox"
                                            checked={form.create_account}
                                            onChange={(event) =>
                                                handleAccountToggle(
                                                    event.target.checked,
                                                )
                                            }
                                            className="w-4 h-4 rounded border-white/20 bg-slate-950/80 text-emerald-400"
                                        />
                                        <span>
                                            {isEdit && employee?.create_account
                                                ? "Manage account"
                                                : "Create account"}
                                        </span>
                                    </label>
                                </div>
                                {form.create_account ? (
                                    <div className="grid gap-4 mt-5">
                                        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                                            <Field
                                                label="Role"
                                                required
                                                error={errors.role_id?.[0]}
                                            >
                                                <Select
                                                    value={
                                                        form.role_id ||
                                                        undefined
                                                    }
                                                    onValueChange={(value) =>
                                                        setField(
                                                            "role_id",
                                                            value,
                                                        )
                                                    }
                                                >
                                                    <SelectTrigger>
                                                        <SelectValue
                                                            placeholder={
                                                                rolesLoading
                                                                    ? "Loading roles..."
                                                                    : "Select role"
                                                            }
                                                        />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {roleOptions.map(
                                                            (role) => (
                                                                <SelectItem
                                                                    key={
                                                                        role.id
                                                                    }
                                                                    value={String(
                                                                        role.id,
                                                                    )}
                                                                >
                                                                    {role.name}
                                                                </SelectItem>
                                                            ),
                                                        )}
                                                    </SelectContent>
                                                </Select>
                                            </Field>
                                            <Field
                                                label="Username"
                                                required
                                                error={
                                                    errors.account_username?.[0]
                                                }
                                            >
                                                <div className="space-y-2">
                                                    <Input
                                                        value={
                                                            form.account_username
                                                        }
                                                        onChange={(e) =>
                                                            setField(
                                                                "account_username",
                                                                e.target.value,
                                                            )
                                                        }
                                                        placeholder="Enter unique username"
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
                                            <div className="flex flex-wrap gap-2">
                                                <span className="text-xs uppercase tracking-[0.2em] text-slate-500">
                                                    Suggestions
                                                </span>
                                                {usernameSuggestions.map(
                                                    (suggestion) => (
                                                        <button
                                                            key={suggestion}
                                                            type="button"
                                                            onClick={() =>
                                                                applySuggestion(
                                                                    suggestion,
                                                                )
                                                            }
                                                            className="px-3 py-1 text-xs transition border rounded-full border-white/10 bg-white/5 text-slate-200 hover:border-emerald-400/30 hover:bg-emerald-400/10 hover:text-white"
                                                        >
                                                            {suggestion}
                                                        </button>
                                                    ),
                                                )}
                                            </div>
                                        ) : null}
                                        <Field
                                            label="Account Email Source"
                                            required
                                            error={
                                                errors.account_email_source?.[0]
                                            }
                                        >
                                            <RadioGroup
                                                value={
                                                    form.account_email_source
                                                }
                                                onValueChange={
                                                    handleEmailSourceChange
                                                }
                                                name="account_email_source"
                                                className="md:grid-cols-2"
                                            >
                                                <RadioGroupItem
                                                    value="employee"
                                                    id="account-email-employee"
                                                >
                                                    <p className="font-medium text-slate-100">
                                                        Use employee identity
                                                        email
                                                    </p>
                                                    <p className="mt-1 text-xs text-slate-400">
                                                        Auto-fill from the Email
                                                        Address field above.
                                                    </p>
                                                </RadioGroupItem>
                                                <RadioGroupItem
                                                    value="custom"
                                                    id="account-email-custom"
                                                >
                                                    <p className="font-medium text-slate-100">
                                                        Use custom account email
                                                    </p>
                                                    <p className="mt-1 text-xs text-slate-400">
                                                        Set a different login
                                                        email for this account.
                                                    </p>
                                                </RadioGroupItem>
                                            </RadioGroup>
                                        </Field>
                                        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                                            <Field
                                                label="Account Email"
                                                required
                                                error={
                                                    errors.account_email?.[0]
                                                }
                                            >
                                                <Input
                                                    type="email"
                                                    value={
                                                        form.account_email_source ===
                                                        "employee"
                                                            ? form.email
                                                            : form.account_email
                                                    }
                                                    onChange={(e) =>
                                                        setField(
                                                            "account_email",
                                                            e.target.value,
                                                        )
                                                    }
                                                    disabled={
                                                        form.account_email_source ===
                                                        "employee"
                                                    }
                                                    className="text-white h-11 rounded-2xl border-white/10 bg-white/5 disabled:opacity-70"
                                                />
                                            </Field>
                                            <Field
                                                label={
                                                    isEdit
                                                        ? "New Password"
                                                        : "Password"
                                                }
                                                required={
                                                    !isEdit ||
                                                    !employee?.create_account
                                                }
                                                error={
                                                    errors.account_password?.[0]
                                                }
                                            >
                                                <Input
                                                    type="password"
                                                    value={
                                                        form.account_password
                                                    }
                                                    onChange={(e) =>
                                                        setField(
                                                            "account_password",
                                                            e.target.value,
                                                        )
                                                    }
                                                    placeholder={
                                                        isEdit
                                                            ? "Leave blank to keep current password"
                                                            : "Set account password"
                                                    }
                                                    className="text-white h-11 rounded-2xl border-white/10 bg-white/5"
                                                />
                                            </Field>
                                            <Field
                                                label="Confirm Password"
                                                required={
                                                    !isEdit ||
                                                    !employee?.create_account ||
                                                    form.account_password !== ""
                                                }
                                                error={
                                                    errors
                                                        .account_password_confirmation?.[0]
                                                }
                                            >
                                                <Input
                                                    type="password"
                                                    value={
                                                        form.account_password_confirmation
                                                    }
                                                    onChange={(e) =>
                                                        setField(
                                                            "account_password_confirmation",
                                                            e.target.value,
                                                        )
                                                    }
                                                    placeholder="Re-enter password"
                                                    className="text-white h-11 rounded-2xl border-white/10 bg-white/5"
                                                />
                                            </Field>
                                        </div>
                                    </div>
                                ) : null}
                            </div>
                        </section>
                        <section className="grid content-start gap-6">
                            <div className="p-5 border rounded-3xl border-white/10 bg-slate-950/40">
                                <p className="text-sm font-medium uppercase tracking-[0.24em] text-violet-300">
                                    Additional notes
                                </p>
                                <div className="grid gap-4 mt-5">
                                    <Field
                                        label="Address"
                                        error={errors.address?.[0]}
                                    >
                                        <textarea
                                            value={form.address}
                                            onChange={(e) =>
                                                setField(
                                                    "address",
                                                    e.target.value,
                                                )
                                            }
                                            rows={5}
                                            className="w-full px-3 py-3 text-sm text-white transition border outline-none app-scrollbar min-h-28 rounded-2xl border-white/10 bg-white/5 focus:border-emerald-400/40 focus:ring-1 focus:ring-emerald-400/40"
                                        />
                                    </Field>
                                    <Field
                                        label="Notes"
                                        error={errors.notes?.[0]}
                                    >
                                        <textarea
                                            value={form.notes}
                                            onChange={(e) =>
                                                setField(
                                                    "notes",
                                                    e.target.value,
                                                )
                                            }
                                            rows={7}
                                            className="w-full px-3 py-3 text-sm text-white transition border outline-none app-scrollbar min-h-40 rounded-2xl border-white/10 bg-white/5 focus:border-emerald-400/40 focus:ring-1 focus:ring-emerald-400/40"
                                        />
                                    </Field>
                                </div>
                            </div>
                            <div className="p-5 border rounded-3xl border-white/10 bg-emerald-500/10">
                                <p className="text-sm font-medium uppercase tracking-[0.24em] text-emerald-300">
                                    Save guide
                                </p>
                                <ul className="mt-4 space-y-3 text-sm text-slate-300">
                                    <li>
                                        Department, section, position, and role
                                        values come from the master-data
                                        modules.
                                    </li>
                                    <li>
                                        Usernames and account emails must be
                                        unique across EmOne accounts.
                                    </li>
                                    <li>
                                        Created accounts can log in immediately
                                        using the saved username or email and
                                        password.
                                    </li>
                                </ul>
                            </div>
                        </section>
                    </div>
                </div>
                <div className="sticky bottom-0 z-20 px-5 py-4 border-t border-white/10 bg-slate-950/85 backdrop-blur-xl md:px-6">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-sm text-slate-400">
                            Review the information above, then save the employee
                            record.
                        </p>
                        <div className="flex items-center gap-3">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => router.visit("/hris/employees")}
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
                                      : "Create Employee"}
                            </Button>
                        </div>
                    </div>
                </div>
            </form>
        </EmployeeWorkspaceShell>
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
