import { router } from "@inertiajs/react";
import { sonnerToast } from "@/lib/sonner-toast";

export const DTR_PROCESS_EVENT = "attendance.dtr.process";

export type DtrProcessStatus =
    | "queued"
    | "started"
    | "progress"
    | "completed"
    | "failed";
export type DtrProcessAction = "generate" | "recalculate";

export type DtrProcessRealtimePayload = {
    event_id?: string;
    action?: DtrProcessAction;
    status?: DtrProcessStatus;
    scope?: string | null;
    batch_name?: string | null;
    period_label?: string | null;
    request_token?: string | null;
    report_id?: number | null;
    report_ids?: number[];
    generated_count?: number;
    progress_percentage?: number;
    message?: string | null;
};

export function isDtrProcessRealtimeEvent(event: {
    type?: string;
    payload?: Record<string, unknown>;
}): event is { type: typeof DTR_PROCESS_EVENT; payload: DtrProcessRealtimePayload } {
    return event.type === DTR_PROCESS_EVENT;
}

export function createRealtimeRequestToken() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
        return crypto.randomUUID();
    }

    return `dtr-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function showDtrProcessToast(payload: DtrProcessRealtimePayload) {
    const actionLabel =
        payload.action === "recalculate" ? "DTR recalculation" : "DTR generation";
    const periodDetail = payload.period_label ? ` for ${payload.period_label}` : "";
    const batchDetail = payload.batch_name ? ` (${payload.batch_name})` : "";
    const description =
        payload.message || `${actionLabel}${periodDetail}${batchDetail}`;

    const commonOptions = {
        description,
        duration:
            payload.status === "queued" ||
            payload.status === "started" ||
            payload.status === "progress"
                ? 4200
                : 5200,
    };

    if (payload.status === "completed") {
        sonnerToast.success(`${actionLabel} complete`, {
            ...commonOptions,
            action:
                payload.report_id || (payload.report_ids?.length ?? 0) > 0
                    ? {
                          label: "Open",
                          onClick: () => router.visit("/attendance-management"),
                      }
                    : undefined,
        });

        return;
    }

    if (payload.status === "failed") {
        sonnerToast.error(`${actionLabel} failed`, commonOptions);

        return;
    }

    if (payload.status === "queued") {
        sonnerToast.loading(`${actionLabel} queued`, commonOptions);
        return;
    }

    sonnerToast.loading(
        payload.status === "progress"
            ? `${actionLabel} in progress`
            : `${actionLabel} started`,
        commonOptions,
    );
}
