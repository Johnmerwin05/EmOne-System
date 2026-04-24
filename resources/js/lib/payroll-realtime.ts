export function createPayrollRequestToken() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
        return crypto.randomUUID();
    }

    return `payroll-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function normalizePayrollProgress(payload: any) {
    if (!payload) {
        return null;
    }

    const percentage = Math.max(
        0,
        Math.min(100, Math.round(Number(payload.percentage ?? 0) || 0)),
    );

    return {
        payroll_run_id:
            payload.payroll_run_id === null || payload.payroll_run_id === undefined
                ? null
                : Number(payload.payroll_run_id),
        dtr_report_id:
            payload.dtr_report_id === null || payload.dtr_report_id === undefined
                ? null
                : Number(payload.dtr_report_id),
        batch_name: payload.batch_name ?? null,
        request_token: payload.request_token ?? null,
        message: payload.message ?? null,
        percentage,
        finished: Boolean(payload.finished),
        failed: Boolean(payload.failed),
        status: payload.status ?? "idle",
    };
}

export function isActivePayrollProcess(progress: any) {
    if (!progress) {
        return false;
    }

    return !progress.finished && ["queued", "processing", "progress", "started"].includes(progress.status);
}
