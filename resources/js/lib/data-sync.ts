import { useEffect, useRef } from "react";

import { invalidateEmployeeListCache } from "@/Pages/HRIS/Employees/cache";

import { invalidateListCache } from "./list-cache";

const DATA_MUTATED_EVENT = "emone:data-mutated";

type DataMutationDetail = {
    method: string;
    scopes: string[];
    url: string;
};

type ScopeRule = {
    match: (url: string) => boolean;
    scopes: string[];
};

const scopeRules: ScopeRule[] = [
    {
        match: (url) =>
            url.includes("/api/leave-requests") ||
            url.includes("/api/overtime-requests") ||
            url.includes("/api/portal/approvals"),
        scopes: [
            "portal-leave-requests",
            "portal-overtime-requests",
            "portal-approvals",
        ],
    },
    {
        match: (url) => url.includes("/api/employees"),
        scopes: ["employees", "users", "schedule-assignments"],
    },
    {
        match: (url) => url.includes("/api/users"),
        scopes: ["users", "employees"],
    },
    {
        match: (url) => url.includes("/api/roles"),
        scopes: ["roles", "users", "employees"],
    },
    {
        match: (url) => url.includes("/api/departments"),
        scopes: ["departments", "sections", "positions", "employees"],
    },
    {
        match: (url) => url.includes("/api/sections"),
        scopes: ["sections", "positions", "employees"],
    },
    {
        match: (url) => url.includes("/api/positions"),
        scopes: ["positions", "employees"],
    },
    {
        match: (url) => url.includes("/api/leave-types"),
        scopes: ["leave-types", "portal-leave-requests", "portal-approvals"],
    },
    {
        match: (url) => url.includes("/api/work-calendars"),
        scopes: ["work-calendar"],
    },
    {
        match: (url) => url.includes("/api/schedule-assignments"),
        scopes: ["schedule-assignments", "portal-schedule"],
    },
];

function resolveMutationScopes(url: string): string[] {
    const normalizedUrl = url.toLowerCase();

    return Array.from(
        new Set(
            scopeRules
                .filter((rule) => rule.match(normalizedUrl))
                .flatMap((rule) => rule.scopes),
        ),
    );
}

function invalidateMutationScopes(scopes: string[]): void {
    scopes.forEach((scope) => {
        if (scope === "employees") {
            invalidateEmployeeListCache();
        }

        invalidateListCache(scope);
    });
}

export function notifyDataMutation(method: string, url: string): void {
    if (typeof window === "undefined") {
        return;
    }

    const scopes = resolveMutationScopes(url);

    if (scopes.length === 0) {
        return;
    }

    invalidateMutationScopes(scopes);

    window.dispatchEvent(
        new CustomEvent<DataMutationDetail>(DATA_MUTATED_EVENT, {
            detail: {
                method,
                scopes,
                url,
            },
        }),
    );
}

export function useDataMutationRefresh(
    scopes: string[],
    onRefresh: () => void,
    enabled = true,
): void {
    const refreshRef = useRef(onRefresh);
    const scopesRef = useRef(scopes);

    refreshRef.current = onRefresh;
    scopesRef.current = scopes;

    useEffect(() => {
        if (!enabled || typeof window === "undefined") {
            return;
        }

        const handleMutation = (event: Event) => {
            const customEvent = event as CustomEvent<DataMutationDetail>;
            const mutatedScopes = customEvent.detail?.scopes ?? [];

            if (
                !mutatedScopes.some((scope) =>
                    scopesRef.current.includes(scope),
                )
            ) {
                return;
            }

            refreshRef.current();
        };

        window.addEventListener(DATA_MUTATED_EVENT, handleMutation);

        return () => {
            window.removeEventListener(DATA_MUTATED_EVENT, handleMutation);
        };
    }, [enabled]);
}
