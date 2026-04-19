import { Toaster as SileoToaster } from "sileo";
import { Toaster as SonnerToaster } from "sonner";
import { useTheme } from "@/hooks/use-theme";

export function Toaster() {
    const { theme } = useTheme();

    return (
        <>
            <SileoToaster theme={theme} position="top-center" />

            <SonnerToaster
                theme={theme}
                position="bottom-right"
                expand
                visibleToasts={5}
                gap={14}
                offset={24}
                toastOptions={{
                    duration: 5200,
                    unstyled: true,
                    classNames: {
                        toast: "emone-sonner-shell",
                    },
                }}
            />
        </>
    );
}
