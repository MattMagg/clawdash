"use client";

import { useTRPC } from "@/lib/trpc/react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const severityBadge: Record<string, { className: string; label: string }> = {
  error: {
    className: "bg-red-500/15 text-red-400 border-red-500/25",
    label: "Error",
  },
  warning: {
    className: "bg-amber-500/15 text-amber-400 border-amber-500/25",
    label: "Warning",
  },
};

export function RecentAlerts() {
  const trpc = useTRPC();
  const { data } = useQuery({
    ...trpc.system.activity.queryOptions({
      showAll: false,
      severity: "error",
      limit: 10,
    }),
    refetchInterval: 10000,
  });

  const alerts = (data?.events ?? []).filter(
    (e: { severity: string }) => e.severity === "error" || e.severity === "warning"
  );

  return (
    <Card className="border-zinc-800 bg-zinc-900">
      <CardHeader>
        <CardTitle className="text-sm font-medium text-zinc-400">
          Recent Alerts
        </CardTitle>
      </CardHeader>
      <CardContent>
        {alerts.length === 0 ? (
          <p className="text-sm text-zinc-500">No recent alerts</p>
        ) : (
          <div className="flex flex-col gap-2">
            {alerts.slice(0, 5).map((alert: { event: string; severity: string; timestamp: number }, i: number) => {
              const badge = severityBadge[alert.severity] ?? severityBadge.warning;
              return (
                <div
                  key={`${alert.event}-${alert.timestamp}-${i}`}
                  className="flex items-center gap-2 text-xs"
                >
                  <Badge className={badge.className}>{badge.label}</Badge>
                  <span className="truncate text-zinc-300">{alert.event}</span>
                  <span className="ml-auto shrink-0 text-zinc-600">
                    {new Date(alert.timestamp).toLocaleTimeString()}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
