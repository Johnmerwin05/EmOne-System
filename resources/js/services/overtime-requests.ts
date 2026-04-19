import type { ApiItemResponse, ApiMessageResponse } from "@/types/api";
import type {
    OvertimeRequest,
    OvertimeRequestCollectionResponse,
    OvertimeRequestListParams,
    OvertimeRequestPayload,
} from "@/types/overtime-request";

import { api } from "@/services/api";

export function fetchOvertimeRequests(params: OvertimeRequestListParams) {
    return api.get<OvertimeRequestCollectionResponse>("/api/overtime-requests", {
        params,
    });
}

export function fetchOvertimeRequest(id: number) {
    return api.get<ApiItemResponse<OvertimeRequest>>(`/api/overtime-requests/${id}`);
}

export function createOvertimeRequest(payload: OvertimeRequestPayload) {
    return api.post<ApiItemResponse<OvertimeRequest>, OvertimeRequestPayload>(
        "/api/overtime-requests",
        payload,
    );
}

export function updateOvertimeRequest(id: number, payload: OvertimeRequestPayload) {
    return api.put<ApiItemResponse<OvertimeRequest>, OvertimeRequestPayload>(
        `/api/overtime-requests/${id}`,
        payload,
    );
}

export function deleteOvertimeRequest(id: number) {
    return api.delete<ApiMessageResponse>(`/api/overtime-requests/${id}`);
}

export function decideOvertimeRequest(
    id: number,
    payload: { decision: "approve" | "reject"; remarks?: string },
) {
    return api.post<ApiItemResponse<OvertimeRequest>, typeof payload>(
        `/api/overtime-requests/${id}/decision`,
        payload,
    );
}
