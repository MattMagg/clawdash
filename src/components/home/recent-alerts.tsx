"use client";

import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

// Alert types for future use when wired to cron failures / gateway issues
// interface Alert {
//   id: string;
//   severity: "error" | "warning" | "info";
//   message: string;
//   timestamp: number;
//   source?: string;
// }

// const severityBadge: Record<string, { className: string; label: string }> = {
//   error: {
//     className: "bg-red-500/15 text-red-400 border-red-500/25",
//     label: "Error",
//   },
//   warning: {
//     className: "bg-amber-500/15 text-amber-400 border-amber-500/25",
//     label: "Warning",
//   },
//   info: {
//     className: "bg-blue-500/15 text-blue-400 border-blue-500/25",
//     label: "Info",
//   },
// };

export function RecentAlerts() {
  // Placeholder — will be populated from cron failure events and gateway issues
  const alerts: never[] = [];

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
        ) : null}
      </CardContent>
    </Card>
  );
}
