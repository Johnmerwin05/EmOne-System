import type { ApiCollectionResponse } from './api';

export interface Department {
    id: number;
    department_code: string;
    department_name: string;
    sections_count?: number;
    employees_count?: number;
    created_at?: string | null;
    updated_at?: string | null;
}

export interface DepartmentFilterValues {
    search: string;
}

export interface DepartmentListParams extends DepartmentFilterValues {
    page: number;
    per_page: number;
}

export interface DepartmentFormValues {
    department_code: string;
    department_name: string;
}

export type DepartmentCollectionResponse = ApiCollectionResponse<
    Department,
    DepartmentFilterValues,
    Record<string, never>
>;
