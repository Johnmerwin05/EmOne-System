import type { EmployeeCollectionResponse } from '@/types/employee';

type CacheEntry = {
    value: EmployeeCollectionResponse;
    expiresAt: number;
};

const employeeListCache = new Map<string, CacheEntry>();
const EMPLOYEE_LIST_TTL = 60 * 1000;

export function buildEmployeeListCacheKey(params: Record<string, unknown>): string {
    return JSON.stringify(params);
}

export function getCachedEmployeeList(key: string): EmployeeCollectionResponse | null {
    const entry = employeeListCache.get(key);

    if (!entry) {
        return null;
    }

    if (Date.now() > entry.expiresAt) {
        employeeListCache.delete(key);
        return null;
    }

    return entry.value;
}

export function setCachedEmployeeList(key: string, value: EmployeeCollectionResponse): void {
    employeeListCache.set(key, {
        value,
        expiresAt: Date.now() + EMPLOYEE_LIST_TTL,
    });
}

export function invalidateEmployeeListCache(): void {
    employeeListCache.clear();
}
