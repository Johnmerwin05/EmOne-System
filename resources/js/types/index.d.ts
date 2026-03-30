export interface User {
    id: number;
    name: string;
    username: string;
    email: string;
    email_verified_at?: string;
    employee_id?: number | null;
    employee?: {
        id: number;
        employee_code: string;
        department: string;
        section: string | null;
        position: string;
    } | null;
    roles?: Array<{
        id: number;
        name: string;
    }>;
    [key: string]: unknown;
}

export type PageProps<
    T extends Record<string, unknown> = Record<string, unknown>,
> = T & {
    auth: {
        user: User | null;
    };
    realtime?: {
        user_channel: string;
    } | null;
};
