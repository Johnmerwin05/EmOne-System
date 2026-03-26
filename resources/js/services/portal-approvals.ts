import { api } from "@/services/api";
import type { PortalApprovalCollectionResponse, PortalApprovalListParams } from "@/types/portal-approval";

export function fetchPortalApprovals(params: PortalApprovalListParams) {
    return api.get<PortalApprovalCollectionResponse>("/api/portal/approvals", {
        params,
    });
}
