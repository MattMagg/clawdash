"use client";

import { useTRPC } from "@/lib/trpc/react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";

interface Model {
  id?: string;
  name?: string;
  provider?: string;
  contextWindow?: number;
  maxOutput?: number;
  capabilities?: string[];
  [key: string]: unknown;
}

function isModelArray(data: unknown): data is Model[] {
  return Array.isArray(data);
}

function isModelObject(
  data: unknown
): data is { models?: Model[]; catalog?: Model[] } {
  return (
    typeof data === "object" &&
    data !== null &&
    (("models" in data && Array.isArray((data as { models?: unknown }).models)) ||
      ("catalog" in data &&
        Array.isArray((data as { catalog?: unknown }).catalog)))
  );
}

function formatNumber(n?: number): string {
  if (n == null) return "\u2014";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(0)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}k`;
  return String(n);
}

export function ModelsList() {
  const trpc = useTRPC();
  const { data, isLoading, error } = useQuery(
    trpc.system.models.queryOptions()
  );

  if (isLoading) {
    return (
      <div className="grid gap-3">
        {[...Array(4)].map((_, i) => (
          <div
            key={i}
            className="h-20 animate-pulse rounded-lg border border-zinc-800 bg-zinc-900"
          />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-red-900/50 bg-zinc-900 p-6">
        <p className="text-sm text-red-400">
          Failed to load models: {error.message}
        </p>
      </div>
    );
  }

  // Handle various response shapes
  const models: Model[] = isModelArray(data)
    ? data
    : isModelObject(data)
      ? data.models ?? data.catalog ?? []
      : [];

  if (models.length === 0) {
    // Fall back to raw JSON if we can't parse structured data
    if (data && !isModelArray(data) && !isModelObject(data)) {
      return (
        <div className="rounded-lg border border-zinc-800 bg-zinc-900">
          <ScrollArea className="h-[calc(100vh-16rem)]">
            <pre className="p-4 font-mono text-xs leading-relaxed text-zinc-300">
              {JSON.stringify(data, null, 2)}
            </pre>
          </ScrollArea>
        </div>
      );
    }

    return (
      <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-6">
        <p className="text-sm text-zinc-500">No models found</p>
      </div>
    );
  }

  return (
    <ScrollArea className="h-[calc(100vh-16rem)]">
      <div className="grid gap-3">
        {models.map((model, i) => (
          <Card
            key={model.id ?? model.name ?? i}
            className="border-zinc-800 bg-zinc-900"
          >
            <CardHeader className="pb-0">
              <CardTitle className="flex items-center gap-2 text-sm font-medium text-zinc-200">
                {model.name ?? model.id ?? `Model ${i + 1}`}
                {model.provider && (
                  <Badge
                    variant="outline"
                    className="border-zinc-700 text-zinc-400 text-xs"
                  >
                    {model.provider}
                  </Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-zinc-400">
                {model.contextWindow != null && (
                  <span>
                    Context: {formatNumber(model.contextWindow)} tokens
                  </span>
                )}
                {model.maxOutput != null && (
                  <span>Max output: {formatNumber(model.maxOutput)}</span>
                )}
                {model.capabilities && model.capabilities.length > 0 && (
                  <div className="flex gap-1">
                    {model.capabilities.map((cap) => (
                      <Badge
                        key={cap}
                        className="bg-blue-500/15 text-blue-400 border-blue-500/25 text-[10px]"
                      >
                        {cap}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
              {/* Show extra fields as raw JSON if no structured fields matched */}
              {!model.contextWindow &&
                !model.maxOutput &&
                !model.capabilities && (
                  <pre className="mt-1 font-mono text-xs text-zinc-500 leading-relaxed">
                    {JSON.stringify(model, null, 2)}
                  </pre>
                )}
            </CardContent>
          </Card>
        ))}
      </div>
    </ScrollArea>
  );
}
