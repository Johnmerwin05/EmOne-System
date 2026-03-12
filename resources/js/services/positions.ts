import { api } from '@/services/api';
import type { ApiItemResponse, ApiMessageResponse } from '@/types/api';
import type {
    Position,
    PositionCollectionResponse,
    PositionFormValues,
    PositionListParams,
} from '@/types/position';

export function fetchPositions(params: PositionListParams) {
    return api.get<PositionCollectionResponse>('/api/positions', {
        params,
    });
}

export function createPosition(payload: PositionFormValues) {
    return api.post<ApiItemResponse<Position>, PositionFormValues>(
        '/api/positions',
        payload,
    );
}

export function updatePosition(id: number, payload: PositionFormValues) {
    return api.put<ApiItemResponse<Position>, PositionFormValues>(
        `/api/positions/${id}`,
        payload,
    );
}

export function deletePosition(id: number) {
    return api.delete<ApiMessageResponse>(`/api/positions/${id}`);
}
