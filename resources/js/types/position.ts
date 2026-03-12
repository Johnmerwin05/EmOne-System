import type { ApiCollectionResponse } from './api';
import type { Department } from './department';
import type { Section } from './section';

export interface Position {
    id: number;
    position_code: string;
    position_name: string;
    department_id: number;
    section_id: number;
    department: Department | null;
    section: Section | null;
    employees_count?: number;
    created_at?: string | null;
    updated_at?: string | null;
}

export interface PositionFilterValues {
    search: string;
    department_id: string;
    section_id: string;
}

export interface PositionListParams extends PositionFilterValues {
    page: number;
    per_page: number;
}

export interface PositionFormValues {
    position_code: string;
    position_name: string;
    department_id: string;
    section_id: string;
}

export interface PositionFilterOptions {
    departments: Department[];
    sections: Section[];
}

export type PositionCollectionResponse = ApiCollectionResponse<
    Position,
    PositionFilterValues,
    PositionFilterOptions
>;
