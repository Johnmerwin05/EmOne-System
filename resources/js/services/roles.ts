import { api } from '@/services/api';
import type { ApiItemResponse, ApiMessageResponse } from '@/types/api';
import type { Role, RoleCollectionResponse, RoleFormValues, RoleListParams } from '@/types/role';

export function fetchRoles(params: RoleListParams) {
    return api.get<RoleCollectionResponse>('/api/roles', {
        params,
    });
}

export function createRole(payload: RoleFormValues) {
    return api.post<ApiItemResponse<Role>, RoleFormValues>('/api/roles', payload);
}

export function updateRole(id: number, payload: RoleFormValues) {
    return api.put<ApiItemResponse<Role>, RoleFormValues>(`/api/roles/${id}`, payload);
}

export function deleteRole(id: number) {
    return api.delete<ApiMessageResponse>(`/api/roles/${id}`);
}
