import { usePage } from "@inertiajs/react";
import { useEffect, useMemo, useState } from "react";

export type SharedSystemSettings = {
    timezone: string;
    company_name: string;
    company_address: string | null;
    company_email: string | null;
    company_phone: string | null;
};

const SYSTEM_SETTINGS_UPDATED_EVENT = "emone:system-settings-updated";

export function emitSystemSettingsUpdated(settings: SharedSystemSettings) {
    if (typeof window === "undefined") {
        return;
    }

    window.dispatchEvent(new CustomEvent(SYSTEM_SETTINGS_UPDATED_EVENT, { detail: settings }));
}

export function useSystemSettings() {
    const { props } = usePage<any>();
    const sharedSettings = props.systemSettings as SharedSystemSettings | undefined;
    const [overrideSettings, setOverrideSettings] = useState<SharedSystemSettings | undefined>(undefined);

    useEffect(() => {
        if (typeof window === "undefined") {
            return;
        }

        const handleSettingsUpdated = (event: Event) => {
            const customEvent = event as CustomEvent<SharedSystemSettings>;
            setOverrideSettings(customEvent.detail);
        };

        window.addEventListener(SYSTEM_SETTINGS_UPDATED_EVENT, handleSettingsUpdated);

        return () => {
            window.removeEventListener(SYSTEM_SETTINGS_UPDATED_EVENT, handleSettingsUpdated);
        };
    }, []);

    return useMemo(() => overrideSettings ?? sharedSettings, [overrideSettings, sharedSettings]);
}
