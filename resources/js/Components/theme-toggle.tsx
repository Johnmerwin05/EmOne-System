import { MoonStar, SunMedium } from "lucide-react";

import { Button } from "@/Components/ui/button";
import { useTheme } from "@/hooks/use-theme";

export function ThemeToggle() {
    const { isDark, toggleTheme } = useTheme();

    return (
        <Button
            type="button"
            variant="outline"
            onClick={toggleTheme}
            className="h-10 rounded-2xl border-slate-300/70 bg-slate-800 text-white shadow-sm hover:bg-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-white dark:hover:bg-white/10"
        >
            {isDark ? (
                <SunMedium className="h-4 w-4 text-amber-500" />
            ) : (
                <MoonStar className="h-4 w-4 text-sky-600" />
            )}
            {isDark ? "Light Mode" : "Dark Mode"}
        </Button>
    );
}
