// @ts-nocheck
import { Head, Link } from "@inertiajs/react";
import {
    Edit3,
    LoaderCircle,
    RefreshCcw,
    ShieldCheck,
    Trash2,
} from "lucide-react";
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
import { deleteRole, fetchRoles } from "@/services/roles";
import type { PaginationMeta } from "@/types/pagination";
import type { Role, RoleFilterValues } from "@/types/role";

const initialFilters: RoleFilterValues = { search: "" };
const initialMeta: PaginationMeta = {
    current_page: 1,
    last_page: 1,
    per_page: 10,
    total: 0,
    from: null,
    to: null,
};

export default function RoleIndexPage() {
    const [roles, setRoles] = useState<Role[]>([]);
    const [filters, setFilters] = useState(initialFilters);
    const [meta, setMeta] = useState(initialMeta);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [deleting, setDeleting] = useState<Role | null>(null);
    const [deletingId, setDeletingId] = useState<number | null>(null);

    useEffect(() => {
        const timeout = window.setTimeout(() => {
            void loadRoles(meta.current_page);
        }, 250);

        return () => window.clearTimeout(timeout);
    }, [filters.search, meta.current_page]);

    const loadRoles = async (targetPage = 1) => {
        const params = { ...filters, page: targetPage, per_page: 10 };
        const cacheKey = buildListCacheKey("roles", params);
        const cached = getCachedList(cacheKey);

        if (cached) {
            setRoles(cached.data);
            setMeta(cached.meta);
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            setError("");

            const response = await fetchRoles(params);
            setRoles(response.data);
            setMeta(response.meta);
            setCachedList(cacheKey, response);
        } catch {
            setError("Unable to load roles right now.");
        } finally {
            setLoading(false);
        }
    };

    const paginationItems = useMemo(
        () => buildPagination(meta.current_page, meta.last_page),
        [meta.current_page, meta.last_page],
    );
    const totalUsers = useMemo(
        () => roles.reduce((count, role) => count + (role.users_count ?? 0), 0),
        [roles],
    );

    useDataMutationRefresh(["roles"], () => {
        void loadRoles(meta.current_page);
    });

    const confirmDelete = async () => {
        if (!deleting) {
            return;
        }

        try {
            setDeletingId(deleting.id);
            await toast.promise(deleteRole(deleting.id), {
                loading: {
                    title: "Deleting role",
                    description:
                        "Removing the role from the access control list.",
                },
                success: {
                    title: "Role deleted",
                    description:
                        "The role was removed from the access control list.",
                },
                error: (deleteError) => ({
                    title: "Delete failed",
                    description:
                        deleteError?.response?.data?.errors?.role?.[0] ||
                        "The role could not be removed.",
                }),
            });
            invalidateListCache("roles");
            setDeleting(null);

            const nextPage =
                roles.length === 1 && meta.current_page > 1
                    ? meta.current_page - 1
                    : meta.current_page;
            if (nextPage !== meta.current_page) {
                setMeta((current) => ({ ...current, current_page: nextPage }));
                return;
            }

            await loadRoles(nextPage);
        } catch (deleteError: any) {
            const message =
                deleteError?.response?.data?.errors?.role?.[0] ||
                "The role could not be removed.";
            setError(message);
        } finally {
            setDeletingId(null);
        }
    };

    return (
        <ManagementWorkspaceShell
            title="Roles"
            description="Manage system roles using the same table, sticky actions, and dark workspace shell used across the HRIS pages."
            eyebrow="System management"
            breadcrumb={["System", "Roles"]}
        >
            <Head title="Roles" />

            <section className="grid gap-4 xl:grid-cols-3">
                <SectionCard>
                    <p className="text-sm text-slate-400">Roles in system</p>
                    <p className="mt-3 text-3xl font-semibold text-foreground">
                        {meta.total}
                    </p>
                </SectionCard>
                <SectionCard>
                    <p className="text-sm text-slate-400">
                        Users assigned on current page
                    </p>
                    <p className="mt-3 text-3xl font-semibold text-foreground">
                        {totalUsers}
                    </p>
                </SectionCard>
                <SectionCard>
                    <div className="flex items-center justify-between gap-4">
                        <div>
                            <p className="text-sm text-slate-400">
                                Permission-enabled roles
                            </p>
                            <p className="mt-3 text-3xl font-semibold text-foreground">
                                {
                                    roles.filter(
                                        (role) =>
                                            (role.permissions_count ?? 0) > 0,
                                    ).length
                                }
                            </p>
                        </div>
                        <div className="p-3 border rounded-2xl border-white/10 bg-white/5">
                            <ShieldCheck className="w-5 h-5 text-sky-300" />
                        </div>
                    </div>
                </SectionCard>
            </section>

            <SectionCard className="p-0">
                <div className="p-5 border-b border-white/10">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                        <div>
                            <h2 className="text-xl font-semibold text-foreground">
                                Role directory
                            </h2>
                            <p className="mt-1 text-sm text-slate-400">
                                Create and update roles used by the EmOne access
                                model.
                            </p>
                        </div>
                        <div className="flex gap-2">
                            <Link href="/maintenance/roles/create" prefetch>
                                <Button className="px-5 text-white h-11 rounded-2xl bg-emerald-500 hover:bg-emerald-400">
                                    Add role
                                </Button>
                            </Link>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => {
                                    invalidateListCache("roles");
                                    void loadRoles(meta.current_page);
                                }}
                                className="text-slate-400 dark:text-slate-300 h-11 rounded-2xl border-white/10 bg-white/5 hover:bg-white/10 hover:text-white"
                            >
                                <RefreshCcw
                                    className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
                                />
                                Refresh
                            </Button>
                        </div>
                    </div>

                    <div className="max-w-xl mt-4">
                        <Input
                            value={filters.search}
                            onChange={(event) => {
                                setFilters({ search: event.target.value });
                                setMeta((current) => ({
                                    ...current,
                                    current_page: 1,
                                }));
                            }}
                            placeholder="Search roles by name"
                            className="h-11 rounded-2xl border-white/10 bg-slate-950/50 text-foreground placeholder:text-slate-500"
                        />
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
                                    Role
                                </TableHead>
                                <TableHead className="px-4 py-2 font-medium text-slate-500">
                                    Users
                                </TableHead>
                                <TableHead className="px-4 py-2 font-medium text-slate-500">
                                    Permissions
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
                                        colSpan={4}
                                        className="px-4 py-16 text-center text-slate-400"
                                    >
                                        <div className="flex items-center justify-center gap-2">
                                            <LoaderCircle className="w-4 h-4 animate-spin" />
                                            Loading roles...
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ) : roles.length === 0 ? (
                                <TableRow className="border-slate-200/70 dark:border-white/10">
                                    <TableCell
                                        colSpan={4}
                                        className="px-4 py-16 text-center text-slate-400"
                                    >
                                        No roles found.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                roles.map((role) => (
                                    <TableRow
                                        key={role.id}
                                        className="border-slate-200/70 dark:border-white/10"
                                    >
                                        <TableCell className="px-4 py-4 text-slate-950 dark:text-white">
                                            <div className="font-medium">
                                                {role.name}
                                            </div>
                                        </TableCell>
                                        <TableCell className="px-4 py-4 text-slate-700 dark:text-slate-300">
                                            {role.users_count ?? 0}
                                        </TableCell>
                                        <TableCell className="px-4 py-4 text-slate-700 dark:text-slate-300">
                                            {role.permissions_count ?? 0}
                                        </TableCell>
                                        <TableCell className="px-4 py-4">
                                            <div className="flex justify-end gap-2">
                                                <Link
                                                    href={`/maintenance/roles/${role.id}/edit`}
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
                                                        setDeleting(role)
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
                        {meta.total} roles.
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
                title="Delete role?"
                description="This action removes the role if it is not assigned to any users."
                confirmText="Confirm Delete"
                onConfirm={confirmDelete}
                loading={Boolean(deletingId)}
                tone="destructive"
            />
        </ManagementWorkspaceShell>
    );
}
