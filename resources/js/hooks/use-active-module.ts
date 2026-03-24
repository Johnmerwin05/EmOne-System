import * as React from "react";
import { usePage } from "@inertiajs/react";

import { getModuleConfig, ModuleConfig, resolveModuleId, setStoredModuleId } from "@/config/modules";

export function useActiveModule(): {
    currentPath: string;
    moduleConfig: ModuleConfig;
} {
    const { url } = usePage();
    const currentPath = React.useMemo(() => url.split("?")[0] || "/", [url]);
    const moduleConfig = React.useMemo(() => getModuleConfig(resolveModuleId(currentPath)), [currentPath]);

    React.useEffect(() => {
        if (currentPath !== "/") {
            setStoredModuleId(moduleConfig.id);
        }
    }, [currentPath, moduleConfig.id]);

    return {
        currentPath,
        moduleConfig,
    };
}
