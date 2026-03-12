import type { PaginationMeta } from './pagination';

export interface ApiItemResponse<T> {
    message: string;
    data: T;
}

export interface ApiMessageResponse {
    message: string;
}

export interface ApiCollectionResponse<
    T,
    TFilters,
    TOptions,
> {
    message: string;
    data: T[];
    meta: PaginationMeta;
    filters: TFilters;
    options: TOptions;
}

