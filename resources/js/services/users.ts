import { api } from '@/services/api';
import type { ApiItemResponse, ApiMessageResponse } from '@/types/api';
import type { ManagedUser, UserCollectionResponse, UserListParams, UserPayload } from '@/types/managed-user';

export function fetchUsers(params: UserListParams) {
    return api.get<UserCollectionResponse>('/api/users', {
        params,
    });
}

export function checkUsernameAvailability(username: string, ignoreId?: number) {
    return api.get<{ message: string; available: boolean }>('/api/users/username-availability', {
        params: {
            username,
            ignore_id: ignoreId,
        },
    });
}

export function createUser(payload: UserPayload) {
    return api.post<ApiItemResponse<ManagedUser>, UserPayload>('/api/users', payload);
}

export function updateUser(id: number, payload: UserPayload) {
    return api.put<ApiItemResponse<ManagedUser>, UserPayload>(`/api/users/${id}`, payload);
}

export function deleteUser(id: number) {
    return api.delete<ApiMessageResponse>(`/api/users/${id}`);
}
