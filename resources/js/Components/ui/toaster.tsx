import "sileo/styles.css";

import { Toaster as SileoToaster } from "sileo";
import { Toaster as SonnerToaster } from "sonner";
import { useTheme } from "@/hooks/use-theme";

export function Toaster() {
    const { theme } = useTheme();

    return (
        <>
            <SileoToaster
                theme={theme}
                position="top-center"
                options={{
                    duration: 4200,
                    roundness: 16,
                }}
            />
            <SonnerToaster
                theme={theme}
                position="bottom-right"
                closeButton
                offset={24}
                toastOptions={{
                    duration: 4800,
                    classNames: {
                        toast: "emone-sonner group",
                        title: "emone-sonner-title",
                        description: "emone-sonner-description",
                        actionButton: "emone-sonner-action",
                        cancelButton: "emone-sonner-cancel",
                        closeButton: "emone-sonner-close",
                    },
                }}
            />
        </>
    );
}
