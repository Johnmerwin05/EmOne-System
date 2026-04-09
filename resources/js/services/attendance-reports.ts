import { api } from "@/services/api";
import type { ApiItemResponse } from "@/types/api";

export function fetchDtrReport(params: {
    start_date: string;
    end_date: string;
    employee_ids?: number[];
}) {
    return api.get<ApiItemResponse<any>>("/api/attendance-reports/dtr", {
        params,
    });
}
