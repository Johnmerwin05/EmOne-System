// @ts-nocheck
import { Head, Link } from "@inertiajs/react";
import { Edit3, LoaderCircle, RefreshCcw, Trash2, UserCog } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Button } from "@/Components/ui/button";
import { ConfirmationDialog } from "@/Components/ui/confirmation-dialog";
import { useDataMutationRefresh } from "@/lib/data-sync";
import { Input } from "@/Components/ui/input";
import {
    Pagination,
    PaginationContent,
    PaginationEllipsis,
    PaginationItem,
    PaginationLink,
    PaginationNext,
    PaginationPrevious,
} from "@/Components/ui/pagination";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/Components/ui/select";
import { toast } from "@/lib/toast";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/Components/ui/table";
import {
    buildListCacheKey,
    getCachedList,
    invalidateListCache,
    setCachedList,
} from "@/lib/list-cache";
import { buildPagination } from "@/lib/pagination";
import { ManagementWorkspaceShell, SectionCard } from "@/Pages/HRIS/shared";
import { deleteUser, fetchUsers } from "@/services/users";
import type { UserFilterValues, ManagedUser } from "@/types/managed-user";
import type { PaginationMeta } from "@/types/pagination";

const ALL_ROLES_VALUE = "__all_roles__";
const initialFilters: UserFilterValues = { search: "", role_id: "" };
const initialMeta: PaginationMeta = {
    current_page: 1,
    last_page: 1,
    per_page: 10,
    total: 0,
    from: null,
    to: null,
};

export default function UserIndexPage() {
    const [users, setUsers] = useState<ManagedUser[]>([]);
    const [filters, setFilters] = useState(initialFilters);
    const [meta, setMeta] = useState(initialMeta);
    const [roles, setRoles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [deleting, setDeleting] = useState<ManagedUser | null>(null);
    const [deletingId, setDeletingId] = useState<number | null>(null);

    useEffect(() => {
        const timeout = window.setTimeout(() => {
            void loadUsers(meta.current_page);
        }, 250);

        return () => window.clearTimeout(timeout);
    }, [filters.search, filters.role_id, meta.current_page]);

    const loadUsers = async (targetPage = 1) => {
        const params = { ...filters, page: targetPage, per_page: 10 };
        const cacheKey = buildListCacheKey("users", params);
        const cached = getCachedList(cacheKey);

        if (cached) {
            setUsers(cached.data);
            setMeta(cached.meta);
            setRoles(cached.options.roles);
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            setError("");

            const response = await fetchUsers(params);
            setUsers(response.data);
            setMeta(response.meta);
            setRoles(response.options.roles);
            setCachedList(cacheKey, response);
        } catch {
            setError("Unable to load users right now.");
        } finally {
            setLoading(false);
        }
    };

    const paginationItems = useMemo(
        () => buildPagination(meta.current_page, meta.last_page),
        [meta.current_page, meta.last_page],
    );
    const linkedEmployees = useMemo(
        () => users.filter((user) => user.employee).length,
        [users],
    );

    useDataMutationRefresh(["users"], () => {
        void loadUsers(meta.current_page);
    });

    const confirmDelete = async () => {
        if (!deleting) {
            return;
        }

        try {
            setDeletingId(deleting.id);
            await toast.promise(deleteUser(deleting.id), {
                loading: {
                    title: "Deleting user",
                    description: "Removing the EmOne account.",
                },
                success: {
                    title: "User deleted",
                    description: "The EmOne account was removed.",
                },
                error: {
                    title: "Delete failed",
                    description: "The user account could not be removed.",
                },
            });
            invalidateListCache("users");
            setDeleting(null);

            const nextPage =
                users.length === 1 && meta.current_page > 1
                    ? meta.current_page - 1
                    : meta.current_page;
            if (nextPage !== meta.current_page) {
                setMeta((current) => ({ ...current, current_page: nextPage }));
                return;
            }

            await loadUsers(nextPage);
        } catch {
            setError("Unable to delete this user.");
        } finally {
            setDeletingId(null);
        }
    };

    return (
        <ManagementWorkspaceShell
            title="Users"
            description="Manage EmOne accounts, employee links, and role assignments using the same themed workspace pattern used elsewhere in the system."
            eyebrow="System management"
            breadcrumb={["System", "Users"]}
        >
            <Head title="Users" />

            <section className="grid gap-4 xl:grid-cols-3">
                <SectionCard>
                    <p className="text-sm text-slate-400">Users in system</p>
                    <p className="mt-3 text-3xl font-semibold text-foreground">
                        {meta.total}
                    </p>
                </SectionCard>
                <SectionCard>
                    <p className="text-sm text-slate-400">
                        Linked employees on current page
                    </p>
                    <p className="mt-3 text-3xl font-semibold text-foreground">
                        {linkedEmployees}
                    </p>
                </SectionCard>
                <SectionCard>
                    <div className="flex items-center justify-between gap-4">
                        <div>
                            <p className="text-sm text-slate-400">
                                Unique roles on current page
                            </p>
                            <p className="mt-3 text-3xl font-semibold text-foreground">
                                {
                                    new Set(
                                        users
                                            .map((user) => user.role?.name)
                                            .filter(Boolean),
                                    ).size
                                }
                            </p>
                        </div>
                        <div className="p-3 border rounded-2xl border-white/10 bg-white/5">
                            <UserCog className="w-5 h-5 text-emerald-300" />
                        </div>
                    </div>
                </SectionCard>
            </section>

            <SectionCard className="p-0">
                <div className="p-5 border-b border-white/10">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                        <div>
                            <h2 className="text-xl font-semibold dark:text-white text-slate-400">
                                User directory
                            </h2>
                            <p className="mt-1 text-sm text-slate-400">
                                Search users by name, email, username, or
                                employee details.
                            </p>
                        </div>
                        <div className="flex gap-2">
                            <Link href="/maintenance/users/create" prefetch>
                                <Button className="px-5 text-white h-11 rounded-2xl bg-emerald-500 hover:bg-emerald-400">
                                    Add user
                                </Button>
                            </Link>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => {
                                    invalidateListCache("users");
                                    void loadUsers(meta.current_page);
                                }}
                                className="dark:text-white text-slate-400 h-11 rounded-2xl border-white/10 bg-white/5 hover:bg-white/10 hover:text-white"
                            >
                                <RefreshCcw
                                    className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
                                />
                                Refresh
                            </Button>
                        </div>
                    </div>

                    <div className="mt-4 grid gap-3 xl:grid-cols-[1.2fr_0.8fr]">
                        <Input
                            value={filters.search}
                            onChange={(event) => {
                                setFilters((current) => ({
                                    ...current,
                                    search: event.target.value,
                                }));
                                setMeta((current) => ({
                                    ...current,
                                    current_page: 1,
                                }));
                            }}
                            placeholder="Search by user or employee details"
                            className="text-white h-11 rounded-2xl border-white/10 bg-slate-950/50 placeholder:text-slate-500"
                        />
                        <Select
                            value={filters.role_id || undefined}
                            onValueChange={(value) => {
                                setFilters((current) => ({
                                    ...current,
                                    role_id:
                                        value === ALL_ROLES_VALUE ? "" : value,
                                }));
                                setMeta((current) => ({
                                    ...current,
                                    current_page: 1,
                                }));
                            }}
                        >
                            <SelectTrigger>
                                <SelectValue placeholder="All roles" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value={ALL_ROLES_VALUE}>
                                    All roles
                                </SelectItem>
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
                    </div>
                </div>

                {error ? (
                    <div className="px-5 pt-5">
                        <div className="px-4 py-3 text-sm border rounded-2xl border-rose-400/20 bg-rose-400/10 text-rose-200">
                            {error}
                        </div>
                    </div>
                ) : null}

                <div className="px-5 pb-2">
                    <Table className="text-left">
                        <TableHeader>
                            <TableRow className="border-slate-200/70 text-xs uppercase tracking-[0.24em] text-slate-500 hover:bg-transparent dark:border-white/10">
                                <TableHead className="px-4 py-2 font-medium text-slate-500">
                                    User
                                </TableHead>
                                <TableHead className="px-4 py-2 font-medium text-slate-500">
                                    Role
                                </TableHead>
                                <TableHead className="px-4 py-2 font-medium text-slate-500">
                                    Employee
                                </TableHead>
                                <TableHead className="px-4 py-2 font-medium text-slate-500">
                                    Email
                                </TableHead>
                                <TableHead className="px-4 py-2 font-medium text-right text-slate-500">
                                    Actions
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {loading ? (
                                <TableRow className="border-slate-200/70 dark:border-white/10">
                                    <TableCell
                                        colSpan={5}
                                        className="px-4 py-16 text-center text-slate-400"
                                    >
                                        <div className="flex items-center justify-center gap-2">
                                            <LoaderCircle className="w-4 h-4 animate-spin" />
                                            Loading users...
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ) : users.length === 0 ? (
                                <TableRow className="border-slate-200/70 dark:border-white/10">
                                    <TableCell
                                        colSpan={5}
                                        className="px-4 py-16 text-center text-slate-400"
                                    >
                                        No users found.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                users.map((user) => (
                                    <TableRow
                                        key={user.id}
                                        className="border-slate-200/70 dark:border-white/10"
                                    >
                                        <TableCell className="px-4 py-4 text-slate-950 dark:text-white">
                                            <div className="font-medium">
                                                {user.name}
                                            </div>
                                            <div className="mt-1 text-xs text-slate-400">
                                                {user.username || "No username"}
                                            </div>
                                        </TableCell>
                                        <TableCell className="px-4 py-4 text-slate-700 dark:text-slate-300">
                                            {user.role?.name ?? "—"}
                                        </TableCell>
                                        <TableCell className="px-4 py-4 text-slate-700 dark:text-slate-300">
                                            {user.employee ? (
                                                <div>
                                                    <div>
                                                        {
                                                            user.employee
                                                                .full_name
                                                        }
                                                    </div>
                                                    <div className="mt-1 text-xs text-slate-500">
                                                        {
                                                            user.employee
                                                                .employee_code
                                                        }
                                                    </div>
                                                </div>
                                            ) : (
                                                "—"
                                            )}
                                        </TableCell>
                                        <TableCell className="px-4 py-4 text-slate-700 dark:text-slate-300">
                                            {user.email}
                                        </TableCell>
                                        <TableCell className="px-4 py-4">
                                            <div className="flex justify-end gap-2">
                                                <Link
                                                    href={`/maintenance/users/${user.id}/edit`}
                                                >
                                                    <Button
                                                        variant="outline"
                                                        className="h-10 text-slate-700 dark:text-slate-300 rounded-2xl border-white/10 bg-white/5 hover:bg-white/10 hover:text-white"
                                                    >
                                                        <Edit3 className="w-4 h-4" />
                                                        Edit
                                                    </Button>
                                                </Link>
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    onClick={() =>
                                                        setDeleting(user)
                                                    }
                                                    className="h-10 text-rose-400 dark:text-rose-400 rounded-2xl border-rose-400/30 bg-rose-400/10 hover:bg-rose-400/20 hover:text-white"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                    Delete
                                                </Button>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </div>

                <div className="flex items-center justify-between gap-4 px-5 py-4 border-t border-white/10">
                    <p className="text-sm text-slate-400">
                        Showing {meta.from ?? 0} to {meta.to ?? 0} of{" "}
                        {meta.total} users.
                    </p>
                    <Pagination>
                        <PaginationContent>
                            <PaginationItem>
                                <PaginationPrevious
                                    href="#"
                                    onClick={(event) => {
                                        event.preventDefault();
                                        if (meta.current_page > 1) {
                                            setMeta((current) => ({
                                                ...current,
                                                current_page:
                                                    current.current_page - 1,
                                            }));
                                        }
                                    }}
                                    className={
                                        meta.current_page === 1
                                            ? "pointer-events-none opacity-50"
                                            : ""
                                    }
                                />
                            </PaginationItem>
                            {paginationItems.map((item, index) => (
                                <PaginationItem key={`${item}-${index}`}>
                                    {item === "ellipsis" ? (
                                        <PaginationEllipsis />
                                    ) : (
                                        <PaginationLink
                                            href="#"
                                            isActive={
                                                item === meta.current_page
                                            }
                                            onClick={(event) => {
                                                event.preventDefault();
                                                setMeta((current) => ({
                                                    ...current,
                                                    current_page: item,
                                                }));
                                            }}
                                        >
                                            {item}
                                        </PaginationLink>
                                    )}
                                </PaginationItem>
                            ))}
                            <PaginationItem>
                                <PaginationNext
                                    href="#"
                                    onClick={(event) => {
                                        event.preventDefault();
                                        if (
                                            meta.current_page < meta.last_page
                                        ) {
                                            setMeta((current) => ({
                                                ...current,
                                                current_page:
                                                    current.current_page + 1,
                                            }));
                                        }
                                    }}
                                    className={
                                        meta.current_page === meta.last_page
                                            ? "pointer-events-none opacity-50"
                                            : ""
                                    }
                                />
                            </PaginationItem>
                        </PaginationContent>
                    </Pagination>
                </div>
            </SectionCard>

            <ConfirmationDialog
                open={Boolean(deleting)}
                onOpenChange={(open) => !open && setDeleting(null)}
                title="Delete user?"
                description="This removes the EmOne login account and its role assignment."
                confirmText="Confirm Delete"
                onConfirm={confirmDelete}
                loading={Boolean(deletingId)}
                tone="destructive"
            />
        </ManagementWorkspaceShell>
    );
}
