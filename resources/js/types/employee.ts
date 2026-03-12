import type { ApiCollectionResponse } from './api';

export interface EmployeeUserSummary {
    id: number;
    email: string;
    role: string | null;
}

export interface Employee {
    id: number;
    employee_code: string;
    first_name: string;
    middle_name: string | null;
    last_name: string;
    full_name: string;
    email: string;
    phone: string | null;
    department: string;
    section: string | null;
    position: string;
    employment_status: string;
    standard_timezone: string;
    hire_date: string;
    salary: number | null;
    sick_leave_balance: number;
    vacation_leave_balance: number;
    address: string | null;
    notes: string | null;
    user?: EmployeeUserSummary | null;
    created_at: string;
    updated_at: string;
}

export interface EmployeeFilterValues {
    search: string;
    department: string;
    section: string;
}

export interface EmployeeFilterOptions {
    departments: string[];
    sections: string[];
}

export interface EmployeeListParams extends EmployeeFilterValues {
    page: number;
    per_page: number;
}

export interface EmployeeFormValues {
    employee_code: string;
    first_name: string;
    middle_name: string;
    last_name: string;
    email: string;
    phone: string;
    department: string;
    section: string;
    position: string;
    employment_status: string;
    standard_timezone: string;
    hire_date: string;
    salary: string;
    sick_leave_balance: string;
    vacation_leave_balance: string;
    address: string;
    notes: string;
    create_account: boolean;
    account_user_id: string;
    account_username: string;
    account_email_source: 'employee' | 'custom';
    account_email: string;
    account_password: string;
    account_password_confirmation: string;
    role_id: string;
}

export interface EmployeePayload extends Omit<EmployeeFormValues, 'salary' | 'sick_leave_balance' | 'vacation_leave_balance'> {
    salary: number | null;
    sick_leave_balance: number | null;
    vacation_leave_balance: number | null;
}

export type EmployeeCollectionResponse = ApiCollectionResponse<
    Employee,
    EmployeeFilterValues,
    EmployeeFilterOptions
>;
