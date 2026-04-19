// @ts-nocheck
const ACTIVE_DTR_PROCESS_STATUSES = [
    "queued",
    "started",
    "processing",
    "progress",
];

export function isActiveDtrProcess(process) {
    return (
        !!process && ACTIVE_DTR_PROCESS_STATUSES.includes(process.status ?? "")
    );
}

export function getDtrProcessProgressValue(process) {
    return Math.max(
        0,
        Math.min(
            100,
            Math.round(
                Number(process?.percentage ?? process?.progress_percentage) || 0,
            ),
        ),
    );
}

export function DtrProcessPercentageLabel({
    process,
    idleLabel,
    activeLabel,
    className,
}) {
    const progressValue = getDtrProcessProgressValue(process);
    const label = isActiveDtrProcess(process)
        ? `${activeLabel} ${progressValue}%`
        : idleLabel;

    return <span className={className}>{label}</span>;
}
