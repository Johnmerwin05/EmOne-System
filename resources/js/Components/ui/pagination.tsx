// @ts-nocheck
import * as React from "react";
import { ChevronLeft, ChevronRight, MoreHorizontal } from "lucide-react";

import { cn } from "@/lib/utils";

function Pagination({ className, ...props }) {
    return (
        <nav
            role="navigation"
            aria-label="pagination"
            className={cn("mx-auto flex w-full justify-center", className)}
            {...props}
        />
    );
}

function PaginationContent({ className, ...props }) {
    return (
        <ul className={cn("flex flex-row items-center gap-2", className)} {...props} />
    );
}

function PaginationItem(props) {
    return <li {...props} />;
}

function PaginationLink({ className, isActive, size = "default", ...props }) {
    return (
        <button
            className={cn(
                "inline-flex h-10 min-w-10 items-center justify-center rounded-xl border px-3 text-sm font-medium transition",
                isActive
                    ? "border-emerald-400/30 bg-emerald-400/15 text-emerald-200"
                    : "border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 hover:text-white",
                size === "icon" && "px-0",
                className,
            )}
            {...props}
        />
    );
}

function PaginationPrevious(props) {
    return (
        <PaginationLink aria-label="Go to previous page" size="default" {...props}>
            <ChevronLeft className="h-4 w-4" />
            <span>Previous</span>
        </PaginationLink>
    );
}

function PaginationNext(props) {
    return (
        <PaginationLink aria-label="Go to next page" size="default" {...props}>
            <span>Next</span>
            <ChevronRight className="h-4 w-4" />
        </PaginationLink>
    );
}

function PaginationEllipsis({ className, ...props }) {
    return (
        <span
            aria-hidden
            className={cn("flex h-10 w-10 items-center justify-center text-slate-500", className)}
            {...props}
        >
            <MoreHorizontal className="h-4 w-4" />
        </span>
    );
}

export {
    Pagination,
    PaginationContent,
    PaginationEllipsis,
    PaginationItem,
    PaginationLink,
    PaginationNext,
    PaginationPrevious,
};
