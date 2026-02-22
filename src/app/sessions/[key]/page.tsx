"use client";

import { use, useMemo, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc/react";
import { SessionWorkspace } from "@/components/sessions/session-workspace";
import { QueryError } from "@/components/ui/query-error";
import Link from "next/link";
import { unwrapSessions, unwrapMessages } from "@/lib/gateway/unwrap";
import {
  useSessionStream,
  SessionStreamContext,
} from "@/hooks/use-session-stream";

export default function SessionWorkspacePage({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  const { key } = use(params);
  const sessionKey = decodeURIComponent(key);
  const trpc = useTRPC();
  const { state: streamState, dispatch: streamDispatch } =
    useSessionStream(sessionKey);
  const streamCtx = useMemo(
    () => ({ state: streamState, dispatch: streamDispatch }),
    [streamState, streamDispatch]
  );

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
  } = useQuery({
    ...trpc.sessions.history.queryOptions({ sessionKey, limit: 500 }),
    refetchInterval: streamState.connected ? false : 5000,
  });

  useEffect(() => {
    if (streamState.lastCompletedSeq > 0) {
      refetchHistory();
    }
  }, [streamState.lastCompletedSeq, refetchHistory]);

  // Find this session from the list to get metadata
  const allSessions = unwrapSessions(listData);
  const session = allSessions.find((s) => s.key === sessionKey);
  const messages = unwrapMessages(historyData);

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
      <div className="flex h-full flex-col gap-4 p-6">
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

  // Determine title for ConfigPanel
  const title = session?.label ?? session?.derivedTitle ?? session?.displayName ?? sessionKey;

  return (
    <SessionStreamContext.Provider value={streamCtx}>
      <SessionWorkspace
        session={(session ?? { key: sessionKey, label: title }) as never}
        messages={messages as never[]}
        isLoadingMessages={historyLoading}
      />
    </SessionStreamContext.Provider>
  );
}
