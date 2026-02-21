"use client";

import { useTRPC } from "@/lib/trpc/react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";

interface Approval {
  id?: string;
  tool?: string;
  agent?: string;
  agentId?: string;
  status?: string;
  requestedAt?: number | string;
  resolvedAt?: number | string;
  [key: string]: unknown;
}

function isApprovalArray(data: unknown): data is Approval[] {
  return Array.isArray(data);
}

function isApprovalObject(
  data: unknown
): data is { approvals?: Approval[]; pending?: Approval[] } {
  return (
    typeof data === "object" &&
    data !== null &&
    (("approvals" in data &&
      Array.isArray((data as { approvals?: unknown }).approvals)) ||
      ("pending" in data &&
        Array.isArray((data as { pending?: unknown }).pending)))
  );
}

function statusBadgeClass(status?: string): string {
  switch (status) {
    case "approved":
      return "bg-emerald-500/15 text-emerald-400 border-emerald-500/25";
    case "denied":
    case "rejected":
      return "bg-red-500/15 text-red-400 border-red-500/25";
    case "pending":
      return "bg-amber-500/15 text-amber-400 border-amber-500/25";
    default:
      return "bg-zinc-700/50 text-zinc-400 border-zinc-600/25";
  }
}

export function ExecApprovals() {
  const trpc = useTRPC();
  const { data, isLoading, error } = useQuery(
    trpc.system.execApprovals.queryOptions()
  );

  if (isLoading) {
    return (
      <div className="grid gap-3">
        {[...Array(3)].map((_, i) => (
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
          Failed to load exec approvals: {error.message}
        </p>
      </div>
    );
  }

  const approvals: Approval[] = isApprovalArray(data)
    ? data
    : isApprovalObject(data)
      ? data.approvals ?? data.pending ?? []
      : [];

  if (approvals.length === 0) {
    // Fall back to raw JSON if we can't parse structured data
    if (data && !isApprovalArray(data) && !isApprovalObject(data)) {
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
        <p className="text-sm text-zinc-500">No exec approvals pending</p>
      </div>
    );
  }

  return (
    <ScrollArea className="h-[calc(100vh-16rem)]">
      <div className="grid gap-3">
        {approvals.map((approval, i) => (
          <Card
            key={approval.id ?? i}
            className="border-zinc-800 bg-zinc-900"
          >
            <CardHeader className="pb-0">
              <CardTitle className="flex items-center gap-2 text-sm font-medium text-zinc-200">
                {approval.tool ?? approval.id ?? `Approval ${i + 1}`}
                {approval.status && (
                  <Badge className={statusBadgeClass(approval.status)}>
                    {approval.status}
                  </Badge>
                )}
                {(approval.agent ?? approval.agentId) && (
                  <Badge
                    variant="outline"
                    className="border-zinc-700 text-zinc-400 text-xs"
                  >
                    {approval.agent ?? approval.agentId}
                  </Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <pre className="font-mono text-xs text-zinc-500 leading-relaxed">
                {JSON.stringify(approval, null, 2)}
              </pre>
            </CardContent>
          </Card>
        ))}
      </div>
    </ScrollArea>
  );
}
