import { api } from "@/services/api";
import type { ApiItemResponse, ApiMessageResponse } from "@/types/api";
import type {
    LeaveRequest,
    LeaveRequestCollectionResponse,
    LeaveRequestListParams,
    LeaveRequestPayload,
} from "@/types/leave-request";

export function fetchLeaveRequests(params: LeaveRequestListParams) {
    return api.get<LeaveRequestCollectionResponse>("/api/leave-requests", {
        params,
    });
}

export function fetchLeaveRequest(id: number) {
    return api.get<ApiItemResponse<LeaveRequest>>(`/api/leave-requests/${id}`);
}

export function createLeaveRequest(payload: LeaveRequestPayload) {
    return api.post<ApiItemResponse<LeaveRequest>, LeaveRequestPayload>("/api/leave-requests", payload);
}

export function updateLeaveRequest(id: number, payload: LeaveRequestPayload) {
    return api.put<ApiItemResponse<LeaveRequest>, LeaveRequestPayload>(`/api/leave-requests/${id}`, payload);
}

export function deleteLeaveRequest(id: number) {
    return api.delete<ApiMessageResponse>(`/api/leave-requests/${id}`);
}

export function decideLeaveRequest(
    id: number,
    payload: { decision: "approve" | "reject"; remarks?: string },
) {
    return api.post<ApiItemResponse<LeaveRequest>, typeof payload>(
        `/api/leave-requests/${id}/decision`,
        payload,
    );
}
