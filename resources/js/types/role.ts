import type { ApiCollectionResponse } from './api';

export interface Role {
    id: number;
    name: string;
    guard_name: string;
    users_count?: number;
    permissions_count?: number;
    created_at?: string | null;
    updated_at?: string | null;
}

export interface RoleFilterValues {
    search: string;
}

export interface RoleListParams extends RoleFilterValues {
    page: number;
    per_page: number;
}

export interface RoleFormValues {
    name: string;
}

export type RoleCollectionResponse = ApiCollectionResponse<
    Role,
    RoleFilterValues,
    Record<string, never>
>;
