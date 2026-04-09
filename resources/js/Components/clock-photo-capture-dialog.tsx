import { Camera, CameraOff, LoaderCircle, RefreshCcw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/Components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/Components/ui/dialog";
import { cn } from "@/lib/utils";

interface ClockPhotoCaptureDialogProps {
    open: boolean;
    mode: "clock-in" | "clock-out";
    busy?: boolean;
    onOpenChange: (open: boolean) => void;
    onSubmit: (photo: File) => Promise<void> | void;
}

const copyByMode = {
    "clock-in": {
        title: "Capture Clock-in Photo",
        submitLabel: "Submit Clock in",
    },
    "clock-out": {
        title: "Capture Clock-out Photo",
        submitLabel: "Submit Clock out",
    },
};

const cameraErrorMessage = "Camera access is required to proceed with Clock-in/Clock-out.";

export function ClockPhotoCaptureDialog({
    open,
    mode,
    busy = false,
    onOpenChange,
    onSubmit,
}: ClockPhotoCaptureDialogProps) {
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const [cameraReady, setCameraReady] = useState(false);
    const [cameraError, setCameraError] = useState<string | null>(null);
    const [capturedPhoto, setCapturedPhoto] = useState<File | null>(null);
    const [capturedPreviewUrl, setCapturedPreviewUrl] = useState<string | null>(null);
    const content = copyByMode[mode];

    const stopStream = useCallback(() => {
        streamRef.current?.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        setCameraReady(false);
    }, []);

    const startCamera = useCallback(() => {
        if (!navigator.mediaDevices?.getUserMedia) {
            setCameraError(cameraErrorMessage);

            return () => undefined;
        }

        let cancelled = false;

        navigator.mediaDevices
            .getUserMedia({
                video: {
                    facingMode: "user",
                    width: { ideal: 1280 },
                    height: { ideal: 720 },
                },
                audio: false,
            })
            .then((stream) => {
                if (cancelled) {
                    stream.getTracks().forEach((track) => track.stop());

                    return;
                }

                streamRef.current = stream;
                setCameraError(null);

                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                    videoRef.current
                        .play()
                        .then(() => {
                            setCameraReady(true);
                        })
                        .catch(() => {
                            setCameraError(cameraErrorMessage);
                        });
                }
            })
            .catch(() => {
                setCameraError(cameraErrorMessage);
                stopStream();
            });

        return () => {
            cancelled = true;
            stopStream();
        };
    }, [stopStream]);

    useEffect(() => {
        return () => {
            stopStream();
        };
    }, [stopStream]);

    useEffect(() => {
        if (!capturedPreviewUrl) {
            return undefined;
        }

        return () => {
            URL.revokeObjectURL(capturedPreviewUrl);
        };
    }, [capturedPreviewUrl]);

    useEffect(() => {
        if (!open) {
            stopStream();
            setCapturedPhoto(null);
            setCapturedPreviewUrl(null);
            setCameraError(null);

            return;
        }

        return startCamera();
    }, [open, startCamera, stopStream]);

    const handleCapture = useCallback(async () => {
        const video = videoRef.current;

        if (!video || !streamRef.current) {
            setCameraError(cameraErrorMessage);

            return;
        }

        const canvas = document.createElement("canvas");
        canvas.width = video.videoWidth || 1280;
        canvas.height = video.videoHeight || 720;

        const context = canvas.getContext("2d");

        if (!context) {
            setCameraError("Unable to prepare the camera capture.");

            return;
        }

        context.drawImage(video, 0, 0, canvas.width, canvas.height);

        const blob = await new Promise<Blob | null>((resolve) => {
            canvas.toBlob(resolve, "image/jpeg", 0.92);
        });

        if (!blob) {
            setCameraError("Unable to capture the photo. Please try again.");

            return;
        }

        const file = new File([blob], `${mode}-${Date.now()}.jpg`, {
            type: "image/jpeg",
        });

        if (capturedPreviewUrl) {
            URL.revokeObjectURL(capturedPreviewUrl);
        }

        setCapturedPhoto(file);
        setCapturedPreviewUrl(URL.createObjectURL(file));
        stopStream();
    }, [capturedPreviewUrl, mode, stopStream]);

    const handleRetake = useCallback(() => {
        if (capturedPreviewUrl) {
            URL.revokeObjectURL(capturedPreviewUrl);
        }

        setCapturedPhoto(null);
        setCapturedPreviewUrl(null);
        setCameraError(null);
        startCamera();
    }, [capturedPreviewUrl, startCamera]);

    const handleSubmit = useCallback(async () => {
        if (!capturedPhoto || busy) {
            return;
        }

        await onSubmit(capturedPhoto);
    }, [busy, capturedPhoto, onSubmit]);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent
                showCloseButton={!busy}
                overlayClassName="bg-slate-950/35 backdrop-blur-md dark:bg-slate-950/55"
                className={cn(
                    "overflow-hidden border border-slate-200/70 bg-white/95 p-0 text-slate-950 shadow-2xl shadow-slate-300/40 dark:border-white/10 dark:bg-slate-950/95 dark:text-white dark:shadow-black/40",
                    "max-w-[calc(100%-1.5rem)] rounded-[28px] sm:max-w-3xl",
                )}
            >
                <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-br from-sky-400/18 via-emerald-400/10 to-transparent" />

                <DialogHeader className="relative gap-3 border-b border-slate-200/70 px-6 pt-6 pb-5 text-left dark:border-white/10">
                    <div className="flex items-start gap-4">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-sky-300/20 bg-sky-400/10 text-sky-600 dark:text-sky-300">
                            <Camera className="h-6 w-6" />
                        </div>
                        <div className="min-w-0 space-y-2">
                            <DialogTitle className="text-xl font-semibold tracking-tight text-slate-950 dark:text-white">
                                {content.title}
                            </DialogTitle>
                            <DialogDescription className="max-w-xl text-sm leading-6 text-slate-600 dark:text-slate-300">
                                Take a live photo before submitting. The final image will be stamped with the current server date and time after upload.
                            </DialogDescription>
                        </div>
                    </div>
                </DialogHeader>

                <div className="space-y-5 px-6 py-6">
                    <div className="overflow-hidden rounded-3xl border border-slate-200/70 bg-slate-950 dark:border-white/10">
                        {capturedPreviewUrl ? (
                            <img
                                src={capturedPreviewUrl}
                                alt="Attendance capture preview"
                                className="aspect-video w-full object-cover"
                            />
                        ) : (
                            <video
                                ref={videoRef}
                                playsInline
                                muted
                                autoPlay
                                className="aspect-video w-full object-cover"
                            />
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        <div className="rounded-2xl border border-slate-200/70 bg-slate-50/90 px-4 py-3 text-sm text-slate-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300">
                            {cameraError
                                ? cameraError
                                : capturedPhoto
                                  ? "Photo captured successfully. You can retake it before submitting."
                                  : cameraReady
                                    ? "Align your face in the preview, then capture your photo."
                                    : "Starting the camera preview..."}
                        </div>

                        {cameraError ? (
                            <div className="inline-flex items-center gap-2 rounded-2xl border border-rose-400/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-200">
                                <CameraOff className="h-4 w-4" />
                                Camera unavailable
                            </div>
                        ) : null}
                    </div>
                </div>

                <DialogFooter className="border-t border-slate-200/70 bg-slate-50/90 px-6 py-4 dark:border-white/10 dark:bg-slate-950/80">
                    <Button
                        type="button"
                        variant="ghost"
                        onClick={() => onOpenChange(false)}
                        disabled={busy}
                        className="h-11 rounded-2xl border border-slate-300/70 bg-slate-800 px-5 text-white hover:bg-slate-700 hover:text-white dark:border-white/10 dark:bg-white/5 dark:text-white dark:hover:bg-white/10"
                    >
                        Cancel
                    </Button>

                    {capturedPhoto ? (
                        <Button
                            type="button"
                            variant="outline"
                            onClick={handleRetake}
                            disabled={busy}
                            className="h-11 rounded-2xl px-5"
                        >
                            <RefreshCcw className="h-4 w-4" />
                            Retake
                        </Button>
                    ) : (
                        <Button
                            type="button"
                            onClick={handleCapture}
                            disabled={busy || !!cameraError || !cameraReady}
                            className="h-11 rounded-2xl bg-sky-500 px-5 text-white hover:bg-sky-400 disabled:bg-sky-500/50"
                        >
                            <Camera className="h-4 w-4" />
                            Capture
                        </Button>
                    )}

                    <Button
                        type="button"
                        onClick={handleSubmit}
                        disabled={busy || !!cameraError || !capturedPhoto}
                        className={cn(
                            "h-11 rounded-2xl px-5 text-white",
                            mode === "clock-out"
                                ? "bg-rose-500 hover:bg-rose-400 disabled:bg-rose-500/50"
                                : "bg-emerald-500 hover:bg-emerald-400 disabled:bg-emerald-500/50",
                        )}
                    >
                        {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
                        {content.submitLabel}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
