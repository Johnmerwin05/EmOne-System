import { api } from "@/services/api";
import type { ApiItemResponse } from "@/types/api";

export function fetchPayrollDashboard() {
    return api.get<ApiItemResponse<any>>("/api/payroll/dashboard");
}

export function fetchPayrollProgress() {
    return api.get<ApiItemResponse<any>>("/api/payroll/progress");
}

export function processPayroll(payload: {
    generated_dtr_report_id: number;
    request_token?: string;
}) {
    return api.post<ApiItemResponse<any>>("/api/payroll/process", payload);
}

export function fetchPayrollRuns() {
    return api.get<ApiItemResponse<any[]>>("/api/payroll/runs");
}

export function fetchPayrollPayslips(params?: Record<string, unknown>) {
    return api.get<ApiItemResponse<any[]>>("/api/payroll/payslips", { params });
}

export function fetchPayrollPayslip(id: number) {
    return api.get<ApiItemResponse<any>>(`/api/payroll/payslips/${id}`);
}

export function fetchPayrollDeductions() {
    return api.get<ApiItemResponse<any[]>>("/api/payroll/deductions");
}

export function fetchPortalPayslips(params?: Record<string, unknown>) {
    return api.get<ApiItemResponse<any[]>>("/api/portal/payslips", { params });
}

export function fetchPortalPayslip(id: number) {
    return api.get<ApiItemResponse<any>>(`/api/portal/payslips/${id}`);
}

export function updatePayrollDeduction(
    id: number,
    payload: {
        name: string;
        category: string;
        calculation_type: string;
        is_active: boolean;
        sort_order: number;
        rules: Record<string, unknown>;
    },
) {
    return api.put<ApiItemResponse<any>, typeof payload>(
        `/api/payroll/deductions/${id}`,
        payload,
    );
}
