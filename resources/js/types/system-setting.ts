export interface SystemSettingValues {
    timezone: string;
    company_name: string;
    company_address: string;
    company_email: string;
    company_phone: string;
}

export interface SystemSettingResponse {
    message: string;
    data: SystemSettingValues;
}
