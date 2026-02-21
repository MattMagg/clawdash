"use client";

import { useState } from "react";
import { useTRPC } from "@/lib/trpc/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

interface Channel {
  id?: string;
  name?: string;
  type?: string;
  kind?: string;
  status?: string;
  connected?: boolean;
  enabled?: boolean;
  error?: string;
  [key: string]: unknown;
}

function isChannelArray(data: unknown): data is Channel[] {
  return Array.isArray(data);
}

function isChannelObject(
  data: unknown
): data is { channels?: Channel[] } {
  return (
    typeof data === "object" &&
    data !== null &&
    "channels" in data &&
    Array.isArray((data as { channels?: unknown }).channels)
  );
}

function isConnected(channel: Channel): boolean {
  if (channel.connected != null) return channel.connected;
  if (channel.status === "connected" || channel.status === "ok") return true;
  if (channel.enabled === true && channel.status !== "error") return true;
  return false;
}

export function ChannelsStatus() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [probing, setProbing] = useState(false);

  const { data, isLoading, error } = useQuery(
    trpc.system.channels.queryOptions()
  );

  const probeQuery = useQuery({
    ...trpc.system.channels.queryOptions({ probe: true }),
    enabled: false,
  });

  async function handleProbe() {
    setProbing(true);
    try {
      await probeQuery.refetch();
      // Invalidate the main query so it picks up fresh data
      queryClient.invalidateQueries({
        queryKey: trpc.system.channels.queryKey(),
      });
    } finally {
      setProbing(false);
    }
  }

  if (isLoading) {
    return (
      <div className="grid gap-3">
        {[...Array(2)].map((_, i) => (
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
          Failed to load channels: {error.message}
        </p>
      </div>
    );
  }

  // Use probe data if available, otherwise use regular data
  const sourceData = probeQuery.data ?? data;

  const channels: Channel[] = isChannelArray(sourceData)
    ? sourceData
    : isChannelObject(sourceData)
      ? sourceData.channels ?? []
      : [];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-zinc-400">
          {channels.length} channel{channels.length !== 1 ? "s" : ""}
        </p>
        <Button
          variant="outline"
          size="sm"
          onClick={handleProbe}
          disabled={probing}
          className="border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100"
        >
          {probing ? "Probing..." : "Probe"}
        </Button>
      </div>

      {channels.length === 0 ? (
        // Fall back to raw JSON if no structured channels found
        sourceData ? (
          <div className="rounded-lg border border-zinc-800 bg-zinc-900">
            <ScrollArea className="h-[calc(100vh-20rem)]">
              <pre className="p-4 font-mono text-xs leading-relaxed text-zinc-300">
                {JSON.stringify(sourceData, null, 2)}
              </pre>
            </ScrollArea>
          </div>
        ) : (
          <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-6">
            <p className="text-sm text-zinc-500">No channels configured</p>
          </div>
        )
      ) : (
        <div className="grid gap-3">
          {channels.map((channel, i) => {
            const connected = isConnected(channel);
            return (
              <Card
                key={channel.id ?? channel.name ?? i}
                className={cn(
                  "border-zinc-800 bg-zinc-900",
                  !connected && "border-l-4 border-l-red-500/60"
                )}
              >
                <CardHeader className="pb-0">
                  <CardTitle className="flex items-center gap-2 text-sm font-medium text-zinc-200">
                    {channel.name ?? channel.id ?? channel.type ?? `Channel ${i + 1}`}
                    <Badge
                      className={
                        connected
                          ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/25"
                          : "bg-red-500/15 text-red-400 border-red-500/25"
                      }
                    >
                      {connected ? "Connected" : "Disconnected"}
                    </Badge>
                    {(channel.type ?? channel.kind) && (
                      <Badge
                        variant="outline"
                        className="border-zinc-700 text-zinc-400 text-xs"
                      >
                        {channel.type ?? channel.kind}
                      </Badge>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {channel.error && (
                    <p className="text-xs text-red-400">{channel.error}</p>
                  )}
                  {!channel.error && (
                    <pre className="font-mono text-xs text-zinc-500 leading-relaxed">
                      {JSON.stringify(channel, null, 2)}
                    </pre>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
