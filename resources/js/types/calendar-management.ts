import type { ApiItemResponse } from "@/types/api";

export interface HolidayEntry {
    id: number;
    date: string;
    name: string;
    holiday_type:
        | "regular_holiday"
        | "special_non_working_holiday"
        | "special_working_holiday"
        | "company_holiday"
        | "company_event";
    holiday_type_label: string;
    description: string | null;
}

export interface DayScheduleSummary {
    assignment_id: number;
    schedule_id: number;
    name: string;
    time_in: string;
    time_out: string;
    notes: string | null;
}

export interface WorkCalendarDayItem {
    date: string;
    day_name: string;
    day_of_week: number;
    month: number;
    month_label: string;
    day_of_month: number;
    is_working_day: boolean;
    is_holiday: boolean;
    holiday: HolidayEntry | null;
    employee_schedule?: DayScheduleSummary | null;
}

export interface WorkCalendarSummary {
    total_days: number;
    working_days: number;
    non_working_days: number;
    holiday_count: number;
}

export interface WorkCalendarData {
    id: number;
    year: number;
    name: string;
    summary: WorkCalendarSummary;
    holidays: HolidayEntry[];
    days: WorkCalendarDayItem[];
}

export interface WorkCalendarUpdatePayload {
    days: Array<{
        date: string;
        is_working_day: boolean;
    }>;
}

export interface HolidayPayload {
    date: string;
    name: string;
    holiday_type:
        | "regular_holiday"
        | "special_non_working_holiday"
        | "special_working_holiday"
        | "company_holiday"
        | "company_event";
    description?: string;
}

export interface EmployeeOption {
    id: number;
    employee_code: string;
    full_name: string;
    department: string | null;
    section: string | null;
    position: string | null;
}

export interface ScheduleDefinition {
    id: number;
    name: string;
    time_in: string;
    time_out: string;
    notes: string | null;
}

export interface ScheduleAssignment {
    id: number;
    start_date: string;
    end_date: string;
    working_days: number[];
    notes: string | null;
    schedule: ScheduleDefinition;
    employees: EmployeeOption[];
    assigned_by: {
        id: number;
        name: string;
    } | null;
}

export interface ScheduleAssignmentPayload {
    employee_ids: number[];
    schedule_name: string;
    time_in: string;
    time_out: string;
    start_date: string;
    end_date: string;
    working_days: number[];
    notes?: string;
}

export interface CalendarPermissions {
    can_manage_calendar: boolean;
    can_assign_schedules: boolean;
}

export interface ScheduleAssignmentCollectionResponse {
    message: string;
    data: ScheduleAssignment[];
    filters: {
        year: number;
    };
    options: {
        employees: EmployeeOption[];
        permissions: CalendarPermissions;
    };
}

export interface PortalSchedulePayload {
    year: number;
    employee: {
        id: number;
        employee_code: string;
        full_name: string;
        department: string | null;
        section: string | null;
        position: string | null;
    } | null;
    calendar: WorkCalendarData;
    assignments: ScheduleAssignment[];
    summary: {
        assigned_days: number;
        holiday_days: number;
        company_working_days: number;
    };
}

export type WorkCalendarResponse = ApiItemResponse<WorkCalendarData>;
export type PortalScheduleResponse = ApiItemResponse<PortalSchedulePayload>;
