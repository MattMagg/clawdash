"use client";

import { Badge } from "@/components/ui/badge";

interface SessionMeta {
  model?: string;
  modelProvider?: string;
  thinkingLevel?: string;
  origin?: {
    label?: string;
    provider?: string;
    surface?: string;
    chatType?: string;
    from?: string;
    to?: string;
  };
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
  contextTokens?: number;
  kind?: string;
  channel?: string;
}

interface ConfigPanelProps {
  session: SessionMeta;
}

function formatTokens(n?: number): string {
  if (n == null) return "—";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return n.toLocaleString();
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-1.5">
      <span className="text-xs text-zinc-500 shrink-0">{label}</span>
      <span className="text-xs text-zinc-300 text-right">{value ?? "—"}</span>
    </div>
  );
}

export function ConfigPanel({ session }: ConfigPanelProps) {
  return (
    <div className="flex flex-col gap-4 p-4">
      {/* Model */}
      <div>
        <h4 className="text-xs font-medium text-zinc-400 mb-2">Model</h4>
        <div className="flex flex-col divide-y divide-zinc-800">
          <Row label="Model" value={session.model} />
          <Row label="Provider" value={session.modelProvider} />
          <Row
            label="Thinking"
            value={
              session.thinkingLevel ? (
                <Badge variant="outline" className="border-zinc-700 text-zinc-400 text-xs">
                  {session.thinkingLevel}
                </Badge>
              ) : (
                "—"
              )
            }
          />
        </div>
      </div>

      {/* Token Usage */}
      <div>
        <h4 className="text-xs font-medium text-zinc-400 mb-2">Token Usage</h4>
        <div className="flex flex-col divide-y divide-zinc-800">
          <Row label="Input" value={formatTokens(session.inputTokens)} />
          <Row label="Output" value={formatTokens(session.outputTokens)} />
          <Row label="Total" value={formatTokens(session.totalTokens)} />
          <Row label="Context" value={formatTokens(session.contextTokens)} />
        </div>
      </div>

      {/* Origin */}
      {session.origin && (
        <div>
          <h4 className="text-xs font-medium text-zinc-400 mb-2">Origin</h4>
          <div className="flex flex-col divide-y divide-zinc-800">
            <Row label="Surface" value={session.origin.surface} />
            <Row label="Provider" value={session.origin.provider} />
            <Row label="Chat Type" value={session.origin.chatType} />
            <Row label="From" value={session.origin.from} />
            <Row label="To" value={session.origin.to} />
          </div>
        </div>
      )}

      {/* Session Info */}
      <div>
        <h4 className="text-xs font-medium text-zinc-400 mb-2">Session</h4>
        <div className="flex flex-col divide-y divide-zinc-800">
          <Row label="Kind" value={session.kind} />
          <Row label="Channel" value={session.channel} />
        </div>
      </div>
    </div>
  );
}
