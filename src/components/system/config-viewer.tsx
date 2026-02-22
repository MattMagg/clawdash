"use client";

import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc/react";
import { CodeBlock } from "@/components/ui/code-block";

export function ConfigViewer() {
  const trpc = useTRPC();
  const { data, isLoading, error } = useQuery(
    trpc.system.config.queryOptions()
  );

  if (isLoading) {
    return (
      <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-6">
        <div className="h-64 animate-pulse rounded bg-zinc-800" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-red-900/50 bg-zinc-900 p-6">
        <p className="text-sm text-red-400">
          Failed to load config: {error.message}
        </p>
      </div>
    );
  }

  const json = JSON.stringify(data, null, 2);

  return (
    <div className="overflow-hidden rounded-xl border border-zinc-800/80 bg-zinc-950/50 shadow-inner ring-1 ring-inset ring-white/5">
      <CodeBlock language="json" value={json} className="border-0 bg-transparent rounded-none shadow-none" />
    </div>
  );
}
