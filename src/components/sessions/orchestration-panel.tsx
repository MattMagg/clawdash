"use client";

import Link from "next/link";

interface OrchestrationPanelProps {
  spawnedBy?: string;
  spawnDepth?: number;
  sessionKey: string;
}

export function OrchestrationPanel({
  spawnedBy,
  spawnDepth,
  sessionKey,
}: OrchestrationPanelProps) {
  const hasOrchestration = spawnedBy || (spawnDepth && spawnDepth > 0);

  return (
    <div className="flex flex-col gap-4 p-4">
      <h4 className="text-xs font-medium text-zinc-400">Orchestration</h4>

      {!hasOrchestration && (
        <p className="text-sm text-zinc-500">
          This is a root session — not spawned by another agent.
        </p>
      )}

      {spawnedBy && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2 text-sm">
            <span className="text-zinc-500">Parent:</span>
            <Link
              href={`/sessions/${encodeURIComponent(spawnedBy)}`}
              className="text-blue-400 hover:text-blue-300 hover:underline"
            >
              {spawnedBy}
            </Link>
          </div>
        </div>
      )}

      {spawnDepth != null && spawnDepth > 0 && (
        <div className="flex items-center gap-2 text-sm">
          <span className="text-zinc-500">Depth:</span>
          <span className="text-zinc-300">{spawnDepth}</span>
        </div>
      )}

      {/* Breadcrumb trail — to be populated when we have parent chain data */}
      {spawnedBy && (
        <div className="mt-2 flex items-center gap-1.5 text-xs text-zinc-500">
          <Link
            href={`/sessions/${encodeURIComponent(spawnedBy)}`}
            className="hover:text-zinc-400"
          >
            parent
          </Link>
          <span>→</span>
          <span className="text-zinc-300">{sessionKey}</span>
        </div>
      )}
    </div>
  );
}
