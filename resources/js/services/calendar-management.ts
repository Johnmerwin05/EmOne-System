import { api } from "@/services/api";
import type { ApiItemResponse, ApiMessageResponse } from "@/types/api";
import type {
    HolidayPayload,
    PortalScheduleResponse,
    ScheduleAssignment,
    ScheduleAssignmentCollectionResponse,
    ScheduleAssignmentPayload,
    WorkCalendarResponse,
    WorkCalendarUpdatePayload,
} from "@/types/calendar-management";

export function fetchWorkCalendar(year: number) {
    return api.get<WorkCalendarResponse>(`/api/work-calendars/${year}`);
}

export function updateWorkCalendar(year: number, payload: WorkCalendarUpdatePayload) {
    return api.put<WorkCalendarResponse, WorkCalendarUpdatePayload>(`/api/work-calendars/${year}`, payload);
}

export function createHoliday(year: number, payload: HolidayPayload) {
    return api.post<WorkCalendarResponse, HolidayPayload>(`/api/work-calendars/${year}/holidays`, payload);
}

export function updateHoliday(year: number, holidayId: number, payload: HolidayPayload) {
    return api.put<WorkCalendarResponse, HolidayPayload>(`/api/work-calendars/${year}/holidays/${holidayId}`, payload);
}

export function deleteHoliday(year: number, holidayId: number) {
    return api.delete<WorkCalendarResponse>(`/api/work-calendars/${year}/holidays/${holidayId}`);
}

export function fetchScheduleAssignments(year: number) {
    return api.get<ScheduleAssignmentCollectionResponse>("/api/schedule-assignments", {
        params: { year },
    });
}

export function createScheduleAssignment(payload: ScheduleAssignmentPayload) {
    return api.post<ApiItemResponse<ScheduleAssignment>, ScheduleAssignmentPayload>("/api/schedule-assignments", payload);
}

export function updateScheduleAssignment(id: number, payload: ScheduleAssignmentPayload) {
    return api.put<ApiItemResponse<ScheduleAssignment>, ScheduleAssignmentPayload>(`/api/schedule-assignments/${id}`, payload);
}

export function deleteScheduleAssignment(id: number) {
    return api.delete<ApiMessageResponse>(`/api/schedule-assignments/${id}`);
}

export function fetchPortalSchedule(year: number) {
    return api.get<PortalScheduleResponse>("/api/portal/schedules", {
        params: { year },
    });
}
