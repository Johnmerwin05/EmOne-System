import type { ApiCollectionResponse } from './api';
import type { Department } from './department';

export interface Section {
    id: number;
    department_id: number;
    department: Department | null;
    section_code: string;
    section_name: string;
    employees_count?: number;
    created_at?: string | null;
    updated_at?: string | null;
}

export interface SectionFilterValues {
    search: string;
    department_id: string;
}

export interface SectionListParams extends SectionFilterValues {
    page: number;
    per_page: number;
}

export interface SectionFormValues {
    department_id: string;
    section_code: string;
    section_name: string;
}

export interface SectionFilterOptions {
    departments: Department[];
}

export type SectionCollectionResponse = ApiCollectionResponse<
    Section,
    SectionFilterValues,
    SectionFilterOptions
>;
