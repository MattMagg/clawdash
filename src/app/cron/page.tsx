"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTRPC } from "@/lib/trpc/react";
import { useQuery } from "@tanstack/react-query";
import { StatusGrid } from "@/components/cron/status-grid";
import { RunHistory } from "@/components/cron/run-history";
import { TimelineView } from "@/components/cron/timeline-view";
import { QueryError } from "@/components/ui/query-error";
import { SkeletonLines } from "@/components/ui/skeleton-rows";
import { unwrapCronJobs } from "@/lib/gateway/unwrap";
import type { CronJob } from "@/types/gateway";

function CronPageContent() {
  const searchParams = useSearchParams();
  const [selectedJobId, setSelectedJobId] = useState<string | null>(
    searchParams.get("job")
  );

  const trpc = useTRPC();
  const { data: cronData, isError, error, refetch } = useQuery(
    trpc.cron.list.queryOptions({ includeDisabled: true })
  );

  const jobs = unwrapCronJobs(cronData);
  const selectedJob = jobs.find((j) => j.id === selectedJobId);

  return (
    <div className="flex flex-col gap-6">
      {/* Cron Jobs */}
      <section>
        <div className="mb-4">
          <h1 className="text-lg font-semibold text-zinc-50">Cron Jobs</h1>
          <p className="text-sm text-zinc-500">
            Scheduled automation across all agents
          </p>
        </div>
        <StatusGrid onSelectJob={setSelectedJobId} />
      </section>

      {/* Run History (conditional) */}
      {selectedJobId && (
        <section>
          <h2 className="mb-3 text-sm font-medium text-zinc-400">
            Run History{selectedJob ? `: ${selectedJob.name}` : ""}
          </h2>
          <RunHistory
            jobId={selectedJobId}
            onClose={() => setSelectedJobId(null)}
          />
        </section>
      )}

      {/* Schedule Timeline */}
      {isError ? (
        <section>
          <QueryError
            error={error}
            label="cron schedule"
            onRetry={() => refetch()}
          />
        </section>
      ) : (
        jobs.length > 0 && (
          <section>
            <h2 className="mb-3 text-sm font-medium text-zinc-400">
              Schedule Timeline
            </h2>
            <TimelineView
              jobs={jobs.map((j: CronJob) => ({
                id: j.id,
                name: j.name,
                agentId: j.agentId,
                enabled: j.enabled,
                schedule: j.schedule,
              }))}
            />
          </section>
        )
      )}
    </div>
  );
}

export default function CronPage() {
  return (
    <Suspense fallback={<SkeletonLines count={6} />}>
      <CronPageContent />
    </Suspense>
  );
}
