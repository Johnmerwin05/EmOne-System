import type { ApiCollectionResponse } from "./api";

export interface LeaveType {
    id: number;
    leave_type_code: string;
    leave_type_name: string;
    description: string | null;
    default_allocation: number | null;
    allocation_type: "monthly" | "yearly" | "custom";
    accrual_rate: number | null;
    yearly_cap: number | null;
    accrual_start_policy: "immediate" | "after_1_year";
    reset_cycle: "yearly" | "none";
    carry_over_policy: "none" | "full" | null;
    created_at: string;
    updated_at: string;
}

export interface LeaveTypeFilterValues {
    search: string;
}

export interface LeaveTypeListParams extends LeaveTypeFilterValues {
    page: number;
    per_page: number;
}

export interface LeaveTypeFormValues {
    leave_type_code: string;
    leave_type_name: string;
    description: string;
    default_allocation: string;
    allocation_type: "monthly" | "yearly" | "custom";
    accrual_rate: string;
    yearly_cap: string;
    accrual_start_policy: "immediate" | "after_1_year";
    reset_cycle: "yearly" | "none";
    carry_over_policy: "none" | "full";
}

export interface LeaveTypePayload {
    leave_type_code: string;
    leave_type_name: string;
    description: string | null;
    default_allocation: number | null;
    allocation_type: "monthly" | "yearly" | "custom";
    accrual_rate: number | null;
    yearly_cap: number | null;
    accrual_start_policy: "immediate" | "after_1_year";
    reset_cycle: "yearly" | "none";
    carry_over_policy: "none" | "full";
}

export type LeaveTypeCollectionResponse = ApiCollectionResponse<
    LeaveType,
    LeaveTypeFilterValues,
    Record<string, never>
>;
