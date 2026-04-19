import type { ApiCollectionResponse } from "./api";
import type { LeaveApproverStep } from "./leave-request";

export interface OvertimeRequest {
    id: number;
    request_type?: string;
    request_type_label?: string;
    employee_id: number;
    employee: {
        id: number;
        employee_code: string;
        full_name: string;
        department: string;
        section: string | null;
        position: string;
    };
    leave_type: string;
    start_date: string;
    end_date: string;
    number_of_days: number;
    reason: string;
    status: string;
    current_approval_level: string | null;
    filing_type: string;
    filing_type_label: string;
    overtime_date: string;
    start_time: string;
    end_time: string;
    requested_hours: number;
    approver_information: {
        current_approver?: {
            id: number;
            name: string;
            role: string | null;
            department: string | null;
            section: string | null;
        } | null;
        final_approver?: {
            id: number;
            name: string;
            role: string | null;
            department: string | null;
            section: string | null;
        } | null;
        steps?: LeaveApproverStep[];
    };
    approval_checks?: {
        available_balance: number | null;
        required_balance: number | null;
        has_sufficient_balance: boolean | null;
        balance_message: string | null;
    };
    actions: {
        can_edit: boolean;
        can_delete: boolean;
        can_decide: boolean;
    };
    submitted_at: string | null;
    approved_at: string | null;
    rejected_at: string | null;
    created_at: string;
    updated_at: string;
}

export interface OvertimeRequestFilterValues {
    search: string;
    status: string;
    filing_type: string;
}

export interface OvertimeRequestListParams extends OvertimeRequestFilterValues {
    page: number;
    per_page: number;
}

export interface OvertimeRequestFormValues {
    overtime_date: string;
    start_time: string;
    end_time: string;
    filing_type: string;
    reason: string;
}

export interface OvertimeRequestPayload {
    overtime_date: string;
    start_time: string;
    end_time: string;
    filing_type: string;
    reason: string;
}

export interface OvertimeRequestFilterOptions {
    statuses: string[];
    filing_types: Array<{
        value: string;
        label: string;
    }>;
}

export interface OvertimeRequestCollectionResponse
    extends ApiCollectionResponse<
        OvertimeRequest,
        OvertimeRequestFilterValues,
        OvertimeRequestFilterOptions
    > {
    employee: {
        id: number;
        employee_code: string;
        full_name: string;
        department: string;
        section: string | null;
        position: string | null;
    };
    approval_queue: OvertimeRequest[];
}
