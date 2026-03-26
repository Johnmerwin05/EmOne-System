import type { ApiCollectionResponse } from "./api";

export interface LeaveApproverStep {
    id: number;
    approval_level: string;
    status: string;
    remarks: string | null;
    acted_at: string | null;
    approver: {
        id: number;
        name: string;
        role: string | null;
        department: string | null;
        section: string | null;
    };
}

export interface LeaveRequest {
    id: number;
    request_type?: string;
    request_type_label?: string;
    employee_id: number;
    leave_type_id: number | null;
    employee: {
        id: number;
        employee_code: string;
        full_name: string;
        department: string;
        section: string | null;
        position: string;
        vacation_leave_balance: number;
        sick_leave_balance: number;
    };
    leave_type: string;
    leave_type_detail?: {
        id: number;
        leave_type_code: string;
        leave_type_name: string;
        default_allocation: number | null;
    } | null;
    start_date: string;
    end_date: string;
    number_of_days: number;
    reason: string;
    status: string;
    current_approval_level: string | null;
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

export interface LeaveRequestFilterValues {
    search: string;
    status: string;
    leave_type_id: string;
}

export interface LeaveRequestListParams extends LeaveRequestFilterValues {
    page: number;
    per_page: number;
}

export interface LeaveRequestFormValues {
    leave_type_id: string;
    start_date: string;
    end_date: string;
    number_of_days: string;
    reason: string;
}

export interface LeaveRequestPayload {
    leave_type_id: number;
    start_date: string;
    end_date: string;
    number_of_days: number;
    reason: string;
}

export interface LeaveRequestFilterOptions {
    statuses: string[];
    leave_types: Array<{
        id: number;
        label: string;
        leave_type_code: string;
        default_allocation: number | null;
        allocation_type: "monthly" | "yearly" | "custom";
        accrual_rate: number | null;
        yearly_cap: number | null;
        accrual_start_policy: "immediate" | "after_1_year";
        reset_cycle: "yearly" | "none";
        carry_over_policy: "none" | "full" | null;
    }>;
}

export interface LeaveRequestCollectionResponse
    extends ApiCollectionResponse<
        LeaveRequest,
        LeaveRequestFilterValues,
        LeaveRequestFilterOptions
    > {
    employee: {
        id: number;
        employee_code: string;
        full_name: string;
        department: string;
        section: string | null;
        vacation_leave_balance: number;
        sick_leave_balance: number;
        leave_balances: Array<{
            leave_type_id: number;
            leave_type_code: string;
            leave_type_name: string;
            eligible_from: string | null;
            cycle_start: string | null;
            earned: number;
            used: number;
            available: number;
        }>;
    };
    approval_queue: LeaveRequest[];
}
