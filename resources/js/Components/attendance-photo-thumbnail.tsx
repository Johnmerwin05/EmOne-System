import { Expand } from "lucide-react";
import { useState } from "react";

import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/Components/ui/dialog";
import { cn } from "@/lib/utils";

interface AttendancePhotoThumbnailProps {
    src?: string | null;
    alt: string;
    timestamp?: string | null;
    timezone: string;
    className?: string;
    formatDateTime: (value?: string | null, timezone?: string) => string;
}

export function AttendancePhotoThumbnail({
    src,
    alt,
    timestamp,
    timezone,
    className,
    formatDateTime,
}: AttendancePhotoThumbnailProps) {
    const [open, setOpen] = useState(false);

    if (!src) {
        return <span className="text-xs text-slate-400">No image</span>;
    }

    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
                className={cn(
                    "group flex items-center gap-3 text-left",
                    className,
                )}
            >
                <div className="relative overflow-hidden border rounded-2xl border-slate-200/70 bg-white/80 dark:border-white/10 dark:bg-slate-950/40">
                    <img
                        src={src}
                        alt={alt}
                        className="object-cover w-16 h-16 transition duration-200 group-hover:scale-105"
                    />
                    <div className="absolute inset-x-0 bottom-0 flex items-center justify-end px-2 py-1 text-white bg-gradient-to-t from-slate-950/70 to-transparent">
                        <Expand className="h-3.5 w-3.5" />
                    </div>
                </div>
            </button>

            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent
                    overlayClassName="bg-slate-950/55 backdrop-blur-md"
                    className="max-w-4xl overflow-hidden rounded-[28px] border border-slate-200/70 bg-white/95 p-0 dark:border-white/10 dark:bg-slate-950/95"
                >
                    <DialogHeader className="px-6 pt-6 pb-4 border-b border-slate-200/70 dark:border-white/10">
                        <DialogTitle className="text-slate-950 dark:text-white">
                            Attendance Photo Preview
                        </DialogTitle>
                        <DialogDescription className="text-slate-600 dark:text-slate-300">
                            {formatDateTime(timestamp, timezone)}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="p-4 bg-slate-950">
                        <img
                            src={src}
                            alt={alt}
                            className="max-h-[75vh] w-full rounded-3xl object-contain"
                        />
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}
