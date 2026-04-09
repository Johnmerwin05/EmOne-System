import { api } from "@/services/api";

export interface ClockWidgetState {
    timezone: string;
    server_time: string;
    attendance_date: string;
    is_clocked_in: boolean;
    has_completed_attendance_today: boolean;
    can_clock_in: boolean;
    can_clock_out: boolean;
    active_log_id?: number | null;
    status_label: string;
    status_message: string;
    last_clock_in?: string | null;
    last_clock_out?: string | null;
}

interface ClockResponse {
    message: string;
    warning?: string | null;
    data: ClockWidgetState;
}

function buildClockPayload(photo: File) {
    const formData = new FormData();
    formData.append("photo", photo);

    return formData;
}

export function fetchClockStatus() {
    return api.get<ClockResponse>("/clock/status");
}

export function clockIn(photo: File) {
    return api.post<ClockResponse, FormData>("/clock/in", buildClockPayload(photo), {
        headers: {
            "Content-Type": "multipart/form-data",
        },
    });
}

export function clockOut(photo: File) {
    return api.post<ClockResponse, FormData>("/clock/out", buildClockPayload(photo), {
        headers: {
            "Content-Type": "multipart/form-data",
        },
    });
}
