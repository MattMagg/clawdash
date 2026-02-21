"use client";

import { useTRPC } from "@/lib/trpc/react";
import { useQuery } from "@tanstack/react-query";
import { ScrollArea } from "@/components/ui/scroll-area";

function syntaxHighlight(json: string): string {
  return json.replace(
    /("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+-]?\d+)?)/g,
    (match) => {
      // Keys (strings followed by colon)
      if (/^"/.test(match) && /:$/.test(match)) {
        return `<span class="text-blue-400">${match}</span>`;
      }
      // Strings
      if (/^"/.test(match)) {
        return `<span class="text-emerald-400">${match}</span>`;
      }
      // Booleans / null
      if (/true|false/.test(match)) {
        return `<span class="text-purple-400">${match}</span>`;
      }
      if (/null/.test(match)) {
        return `<span class="text-zinc-500">${match}</span>`;
      }
      // Numbers
      return `<span class="text-amber-400">${match}</span>`;
    }
  );
}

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

  const formatted = JSON.stringify(data, null, 2);
  const highlighted = syntaxHighlight(formatted);

  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900">
      <ScrollArea className="h-[calc(100vh-16rem)]">
        <pre className="p-4 font-mono text-xs leading-relaxed">
          <code dangerouslySetInnerHTML={{ __html: highlighted }} />
        </pre>
      </ScrollArea>
    </div>
  );
}
