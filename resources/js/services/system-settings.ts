import { api } from "@/services/api";
import type { SystemSettingResponse, SystemSettingValues } from "@/types/system-setting";

export function fetchSystemSettings() {
    return api.get<SystemSettingResponse>("/api/system-settings");
}

export function updateSystemSettings(payload: SystemSettingValues) {
    return api.put<SystemSettingResponse, SystemSettingValues>("/api/system-settings", payload);
}
