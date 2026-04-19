export interface SystemSettingValues {
    timezone: string;
    company_name: string;
    company_address: string;
    company_email: string;
    company_phone: string;
    holiday_pay_rules?: Record<string, unknown>;
}

export interface SystemSettingResponse {
    message: string;
    data: SystemSettingValues;
}
