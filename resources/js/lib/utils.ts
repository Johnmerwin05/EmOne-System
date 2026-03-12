import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

export function formatCurrency(value: number | null): string {
    if (value === null) {
        return "N/A";
    }

    return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "Php",
        maximumFractionDigits: 2,
    }).format(value);
}

export function formatDateTime(value?: string | null, timezone?: string) {
    if (!value) {
        return "�";
    }

    return new Intl.DateTimeFormat("en-US", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: timezone,
    }).format(new Date(value));
}

export function formatMinutes(minutes?: number | null) {
    if (!minutes) {
        return "0h 0m";
    }

    const hours = Math.floor(minutes / 60);
    const remainder = minutes % 60;

    return `${hours}h ${remainder}m`;
}

export function formatDate(value?: string | null, timezone?: string) {
    if (!value) {
        return "�";
    }

    return new Intl.DateTimeFormat("en-CA", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        timeZone: timezone,
    }).format(new Date(value));
}
