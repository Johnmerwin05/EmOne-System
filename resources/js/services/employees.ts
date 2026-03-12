import { api } from '@/services/api';
import type { ApiItemResponse, ApiMessageResponse } from '@/types/api';
import type { Employee, EmployeeCollectionResponse, EmployeeListParams, EmployeePayload } from '@/types/employee';

export function fetchEmployees(params: EmployeeListParams) {
    return api.get<EmployeeCollectionResponse>('/api/employees', {
        params,
    });
}

export function fetchEmployee(id: number) {
    return api.get<ApiItemResponse<Employee>>(`/api/employees/${id}`);
}

export function createEmployee(payload: EmployeePayload) {
    return api.post<ApiItemResponse<Employee>, EmployeePayload>('/api/employees', payload);
}

export function updateEmployee(id: number, payload: EmployeePayload) {
    return api.put<ApiItemResponse<Employee>, EmployeePayload>(`/api/employees/${id}`, payload);
}

export function deleteEmployee(id: number) {
    return api.delete<ApiMessageResponse>(`/api/employees/${id}`);
}
