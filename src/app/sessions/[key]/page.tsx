"use client";

import { use } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc/react";
import { SessionWorkspace } from "@/components/sessions/session-workspace";
import { QueryError } from "@/components/ui/query-error";
import Link from "next/link";

interface Message {
  role: string;
  content?: string;
  text?: string;
  ts?: number;
}

export default function SessionWorkspacePage({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  const { key } = use(params);
  const sessionKey = decodeURIComponent(key);
  const trpc = useTRPC();

  // Load session metadata from sessions.list (includes label, derivedTitle)
  const { data: listData } = useQuery(
    trpc.sessions.list.queryOptions({
      includeDerivedTitles: true,
    })
  );

  // Load transcript with 5s polling
  const {
    data: historyData,
    isLoading: historyLoading,
    isError: historyError,
    error: historyErr,
    refetch: refetchHistory,
  } = useQuery(
    trpc.sessions.history.queryOptions({ sessionKey, limit: 500 })
  );

  // Find this session from the list to get metadata
  const allSessions =
    (listData as { sessions?: Record<string, unknown>[] })?.sessions ?? [];
  const session = allSessions.find(
    (s) => (s.key as string) === sessionKey
  ) as Record<string, unknown> | undefined;
  const messages = (
    (historyData as { messages?: Message[] })?.messages ?? []
  ) as Message[];

  // Session not found — list loaded but key not found, and history also failed
  const listLoaded = !!listData;
  const sessionExists = !!session || (historyData && messages.length > 0);

  if (listLoaded && !sessionExists && !historyLoading && !historyData) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <div className="max-w-sm text-center">
          <h2 className="mb-2 text-lg font-semibold text-zinc-100">
            Session not found
          </h2>
          <p className="mb-1 text-sm text-zinc-400">
            No session with key{" "}
            <code className="rounded bg-zinc-800 px-1 text-xs font-mono">
              {sessionKey}
            </code>
          </p>
          <p className="mb-6 text-xs text-zinc-500">
            It may have expired or been removed.
          </p>
          <Link
            href="/sessions"
            className="rounded-md bg-zinc-700 px-4 py-2 text-sm font-medium text-zinc-100 transition-colors hover:bg-zinc-600"
          >
            Back to Sessions
          </Link>
        </div>
      </div>
    );
  }

  // Error loading history
  if (historyError && !historyLoading) {
    return (
      <div className="flex h-full flex-col gap-4">
        <div>
          <h1 className="truncate text-lg font-semibold text-zinc-50">
            {sessionKey}
          </h1>
        </div>
        <QueryError
          error={historyErr}
          label="session transcript"
          onRetry={() => refetchHistory()}
        />
      </div>
    );
  }

  const resolvedSession = (session ?? { key: sessionKey }) as Record<
    string,
    unknown
  >;
  const title =
    (resolvedSession.label as string) ??
    (resolvedSession.derivedTitle as string) ??
    (resolvedSession.displayName as string) ??
    sessionKey;

  return (
    <div className="flex h-full flex-col gap-4">
      <div>
        <h1 className="truncate text-lg font-semibold text-zinc-50">
          {title}
        </h1>
        <p className="font-mono text-xs text-zinc-500">{sessionKey}</p>
      </div>
      <div className="min-h-0 flex-1">
        <SessionWorkspace
          session={resolvedSession as never}
          messages={messages}
          isLoadingMessages={historyLoading}
        />
      </div>
    </div>
  );
}
