import { api } from '@/services/api';
import type { ApiItemResponse, ApiMessageResponse } from '@/types/api';
import type {
    Department,
    DepartmentCollectionResponse,
    DepartmentFormValues,
    DepartmentListParams,
} from '@/types/department';

export function fetchDepartments(params: DepartmentListParams) {
    return api.get<DepartmentCollectionResponse>('/api/departments', {
        params,
    });
}

export function createDepartment(payload: DepartmentFormValues) {
    return api.post<ApiItemResponse<Department>, DepartmentFormValues>(
        '/api/departments',
        payload,
    );
}

export function updateDepartment(id: number, payload: DepartmentFormValues) {
    return api.put<ApiItemResponse<Department>, DepartmentFormValues>(
        `/api/departments/${id}`,
        payload,
    );
}

export function deleteDepartment(id: number) {
    return api.delete<ApiMessageResponse>(`/api/departments/${id}`);
}
