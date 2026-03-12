import type { ApiCollectionResponse } from './api';
import type { Role } from './role';

export interface ManagedUserEmployee {
    id: number;
    employee_code: string;
    full_name: string;
    department: string;
    section: string | null;
    position: string;
    employment_status: string;
}

export interface ManagedUser {
    id: number;
    name: string;
    username: string | null;
    email: string;
    employee_id: number | null;
    employee: ManagedUserEmployee | null;
    role_id: number | null;
    role: Pick<Role, 'id' | 'name'> | null;
    created_at?: string | null;
    updated_at?: string | null;
}

export interface UserFilterValues {
    search: string;
    role_id: string;
}

export interface UserListParams extends UserFilterValues {
    page: number;
    per_page: number;
}

export interface UserFilterOptions {
    roles: Pick<Role, 'id' | 'name'>[];
}

export interface UserFormValues {
    name: string;
    username: string;
    email_source: 'employee' | 'custom';
    email: string;
    password: string;
    password_confirmation: string;
    role_id: string;
    employee_id: string;
}

export interface UserPayload extends UserFormValues {}

export type UserCollectionResponse = ApiCollectionResponse<
    ManagedUser,
    UserFilterValues,
    UserFilterOptions
>;
