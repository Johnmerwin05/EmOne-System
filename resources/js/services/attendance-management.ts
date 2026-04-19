import { api } from "@/services/api";
import type { ApiCollectionResponse, ApiItemResponse } from "@/types/api";

export function fetchAttendanceManagementLogs(params: Record<string, unknown>) {
    return api.get<ApiCollectionResponse<any, any, any>>(
        "/api/attendance-management/logs",
        {
            params,
        },
    );
}

export function fetchAttendanceManagementDtrProgress() {
    return api.get<ApiItemResponse<any>>(
        "/api/attendance-management/dtr-progress",
    );
}

export function generateAttendanceManagementDtr(payload: {
    scope: string;
    division?: string;
    section?: string;
    batch_name: string;
    reference_month: string;
    cutoff: string;
    request_token?: string;
}) {
    return api.post<ApiItemResponse<any>>(
        "/api/attendance-management/dtr-reports",
        payload,
    );
}

export function recalculateAttendanceManagementDtr(
    id: number,
    payload?: { request_token?: string },
) {
    return api.post<ApiItemResponse<any>>(
        `/api/attendance-management/dtr-reports/${id}/recalculate`,
        payload ?? {},
    );
}

export function fetchAttendanceManagementGeneratedDtrReport(id: number) {
    return api.get<ApiItemResponse<any>>(
        `/api/attendance-management/dtr-reports/${id}`,
    );
}

export function updateAttendanceManagementLog(
    id: number,
    payload: {
        attendance_date: string;
        clock_in_time?: string;
        clock_out_time?: string;
        timezone?: string;
    },
) {
    return api.put<ApiItemResponse<any>, typeof payload>(
        `/api/attendance-management/logs/${id}`,
        payload,
    );
}

export function fetchPortalAttendanceReports(
    params?: Record<string, unknown>,
) {
    return api.get<ApiItemResponse<any[]>>("/api/portal/attendance/reports", {
        params,
    });
}

export function fetchPortalAttendanceReport(id: number) {
    return api.get<ApiItemResponse<any>>(
        `/api/portal/attendance/reports/${id}`,
    );
}
