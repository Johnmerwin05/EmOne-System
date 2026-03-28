import { useEffect, useMemo, useState } from "react";

export type AppTheme = "dark" | "light";

const THEME_STORAGE_KEY = "emone.theme";
const DEFAULT_THEME: AppTheme = "dark";

export function applyTheme(theme: AppTheme) {
    if (typeof document === "undefined") {
        return;
    }

    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    root.dataset.theme = theme;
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
    }, [theme]);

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
