import { api } from '@/services/api';
import type { ApiItemResponse, ApiMessageResponse } from '@/types/api';
import type {
    Section,
    SectionCollectionResponse,
    SectionFormValues,
    SectionListParams,
} from '@/types/section';

export function fetchSections(params: SectionListParams) {
    return api.get<SectionCollectionResponse>('/api/sections', {
        params,
    });
}

export function createSection(payload: SectionFormValues) {
    return api.post<ApiItemResponse<Section>, SectionFormValues>(
        '/api/sections',
        payload,
    );
}

export function updateSection(id: number, payload: SectionFormValues) {
    return api.put<ApiItemResponse<Section>, SectionFormValues>(
        `/api/sections/${id}`,
        payload,
    );
}

export function deleteSection(id: number) {
    return api.delete<ApiMessageResponse>(`/api/sections/${id}`);
}
