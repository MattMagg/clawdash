"use client";

import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { vscDarkPlus } from "react-syntax-highlighter/dist/esm/styles/prism";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc/react";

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
    <div className="overflow-auto rounded-lg border border-zinc-800 bg-zinc-950">
      <SyntaxHighlighter
        language="json"
        style={vscDarkPlus}
        customStyle={{
          margin: 0,
          padding: "1rem",
          background: "transparent",
          fontSize: "0.8125rem",
        }}
      >
        {json}
      </SyntaxHighlighter>
    </div>
  );
}
