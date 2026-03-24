import { api } from "@/services/api";
import type { ApiItemResponse, ApiMessageResponse } from "@/types/api";
import type { LeaveType, LeaveTypeCollectionResponse, LeaveTypeListParams, LeaveTypePayload } from "@/types/leave-type";

export function fetchLeaveTypes(params: LeaveTypeListParams) {
    return api.get<LeaveTypeCollectionResponse>("/api/leave-types", {
        params,
    });
}

export function createLeaveType(payload: LeaveTypePayload) {
    return api.post<ApiItemResponse<LeaveType>, LeaveTypePayload>("/api/leave-types", payload);
}

export function updateLeaveType(id: number, payload: LeaveTypePayload) {
    return api.put<ApiItemResponse<LeaveType>, LeaveTypePayload>(`/api/leave-types/${id}`, payload);
}

export function deleteLeaveType(id: number) {
    return api.delete<ApiMessageResponse>(`/api/leave-types/${id}`);
}
