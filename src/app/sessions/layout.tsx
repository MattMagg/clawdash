"use client";

import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc/react";
import { SessionSidebar } from "@/components/sessions/session-sidebar";
import { unwrapSessions } from "@/lib/gateway/unwrap";

export default function SessionsLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const trpc = useTRPC();

    const { data: sessionsData, isLoading } = useQuery(
        trpc.sessions.list.queryOptions({
            includeDerivedTitles: true,
        })
    );

    const sessions = unwrapSessions(sessionsData);

    return (
        <div className="flex h-[calc(100vh-theme(spacing.16))] w-full overflow-hidden rounded-lg border border-zinc-800">
            {/* Sidebar Area */}
            <div className="w-72 shrink-0 border-r border-zinc-800 bg-zinc-900/40">
                <SessionSidebar sessions={sessions as never[]} isLoading={isLoading} />
            </div>

            {/* Main Content Area */}
            <div className="flex-1 min-w-0 bg-zinc-950 relative">
                {children}
            </div>
        </div>
    );
}
