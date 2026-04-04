import { useEffect, useMemo, useState } from "react";

export type AppTheme = "dark" | "light";

const THEME_STORAGE_KEY = "emone.theme";
const DEFAULT_THEME: AppTheme = "dark";
const THEME_EVENT = "emone:theme-change";

export function applyTheme(theme: AppTheme) {
    if (typeof document === "undefined") {
        return;
    }

    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    root.dataset.theme = theme;
}

function emitThemeChange(theme: AppTheme) {
    if (typeof window === "undefined") {
        return;
    }

    window.dispatchEvent(
        new CustomEvent<AppTheme>(THEME_EVENT, {
            detail: theme,
        }),
    );
}

export function resolveInitialTheme(): AppTheme {
    if (typeof window === "undefined") {
        return DEFAULT_THEME;
    }

    const storedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);

    return storedTheme === "light" || storedTheme === "dark"
        ? storedTheme
        : DEFAULT_THEME;
}

export function initializeTheme() {
    applyTheme(resolveInitialTheme());
}

export function useTheme() {
    const [theme, setThemeState] = useState<AppTheme>(resolveInitialTheme);

    useEffect(() => {
        applyTheme(theme);
        window.localStorage.setItem(THEME_STORAGE_KEY, theme);
        emitThemeChange(theme);
    }, [theme]);

    useEffect(() => {
        const syncTheme = (nextTheme: AppTheme) => {
            setThemeState((current) =>
                current === nextTheme ? current : nextTheme,
            );
        };

        const handleThemeChange = (event: Event) => {
            const nextTheme = (event as CustomEvent<AppTheme>).detail;

            if (nextTheme === "light" || nextTheme === "dark") {
                syncTheme(nextTheme);
            }
        };

        const handleStorage = (event: StorageEvent) => {
            if (event.key !== THEME_STORAGE_KEY) {
                return;
            }

            if (event.newValue === "light" || event.newValue === "dark") {
                syncTheme(event.newValue);
            }
        };

        window.addEventListener(THEME_EVENT, handleThemeChange);
        window.addEventListener("storage", handleStorage);

        return () => {
            window.removeEventListener(THEME_EVENT, handleThemeChange);
            window.removeEventListener("storage", handleStorage);
        };
    }, []);

    return useMemo(
        () => ({
            theme,
            isDark: theme === "dark",
            setTheme: setThemeState,
            toggleTheme: () =>
                setThemeState((current) =>
                    current === "dark" ? "light" : "dark",
                ),
        }),
        [theme],
    );
}
