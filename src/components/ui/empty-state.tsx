import * as React from "react";
import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface EmptyStateProps extends React.HTMLAttributes<HTMLDivElement> {
    icon: LucideIcon;
    title: string;
    description?: string;
    action?: React.ReactNode;
}

export function EmptyState({
    icon: Icon,
    title,
    description,
    action,
    className,
    ...props
}: EmptyStateProps) {
    return (
        <div
            className={cn(
                "flex min-h-[400px] flex-col items-center justify-center rounded-xl border border-dashed border-zinc-800 bg-zinc-950/50 p-8 text-center animate-in fade-in duration-500",
                className
            )}
            {...props}
        >
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-zinc-900/50 ring-1 ring-zinc-800/50 mb-6">
                <Icon className="h-10 w-10 text-zinc-500" strokeWidth={1.5} />
            </div>
            <h3 className="mt-4 text-lg font-semibold text-zinc-200">{title}</h3>
            {description && (
                <p className="mt-2 text-sm text-zinc-500 max-w-sm">{description}</p>
            )}
            {action && <div className="mt-8">{action}</div>}
        </div>
    );
}
