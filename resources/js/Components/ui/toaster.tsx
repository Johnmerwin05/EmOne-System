import "sileo/styles.css";

import { Toaster as SileoToaster } from "sileo";

export function Toaster() {
    return (
        <SileoToaster
            theme="dark"
            position="top-center"
            options={{
                duration: 4200,
                // fill: "rgba(2, 6, 23, 0.96)",
                roundness: 16,
            }}
        />
    );
}
