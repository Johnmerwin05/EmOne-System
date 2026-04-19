import type { ApiCollectionResponse } from "./api";
import type { LeaveRequest } from "./leave-request";
import type { OvertimeRequest } from "./overtime-request";

export type ApprovalRequest = LeaveRequest | OvertimeRequest;

export interface PortalApprovalFilterValues {
    search: string;
    status: string;
    request_type: string;
}

export interface PortalApprovalListParams extends PortalApprovalFilterValues {
    page: number;
    per_page: number;
}

export interface PortalApprovalFilterOptions {
    statuses: string[];
    request_types: Array<{
        value: string;
        label: string;
    }>;
}

export interface PortalApprovalCollectionResponse
    extends ApiCollectionResponse<
        ApprovalRequest,
        PortalApprovalFilterValues,
        PortalApprovalFilterOptions
    > {
    summary: {
        pending: number;
        approved: number;
        rejected: number;
        actionable: number;
    };
    permissions: {
        can_decide: boolean;
        role_scope: string;
        role_scope_description: string;
        can_view_team_requests: boolean;
    };
    polling: {
        interval_ms: number;
    };
    sources: {
        leave_enabled: boolean;
        overtime_enabled: boolean;
    };
}
