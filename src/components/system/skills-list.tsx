"use client";

import { useTRPC } from "@/lib/trpc/react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface Skill {
  name?: string;
  id?: string;
  description?: string;
  agentId?: string;
  enabled?: boolean;
  [key: string]: unknown;
}

function isSkillArray(data: unknown): data is Skill[] {
  return Array.isArray(data);
}

function isSkillObject(data: unknown): data is { skills?: Skill[] } {
  return (
    typeof data === "object" &&
    data !== null &&
    "skills" in data &&
    Array.isArray((data as { skills?: unknown }).skills)
  );
}

export function SkillsList() {
  const trpc = useTRPC();
  const { data, isLoading, error } = useQuery(
    trpc.agents.skills.queryOptions()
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
          Failed to load skills: {error.message}
        </p>
      </div>
    );
  }

  // Handle various response shapes
  const skills: Skill[] = isSkillArray(data)
    ? data
    : isSkillObject(data)
      ? data.skills ?? []
      : [];

  if (skills.length === 0) {
    // Fall back to raw JSON if we can't parse structured data
    if (data && !isSkillArray(data) && !isSkillObject(data)) {
      return (
        <div className="rounded-lg border border-zinc-800 bg-zinc-900">
          <pre className="p-4 font-mono text-xs leading-relaxed text-zinc-300">
            {JSON.stringify(data, null, 2)}
          </pre>
        </div>
      );
    }

    return (
      <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-6">
        <p className="text-sm text-zinc-500">No skills registered</p>
      </div>
    );
  }

  return (
    <div className="grid gap-3">
      {skills.map((skill, i) => (
        <Card key={skill.id ?? skill.name ?? i} className="border-zinc-800 bg-zinc-900">
          <CardHeader className="pb-0">
            <CardTitle className="flex items-center gap-2 text-sm font-medium text-zinc-200">
              {skill.name ?? skill.id ?? `Skill ${i + 1}`}
              {skill.enabled !== undefined && (
                <Badge
                  className={
                    skill.enabled
                      ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/25"
                      : "bg-zinc-700/50 text-zinc-500 border-zinc-600/25"
                  }
                >
                  {skill.enabled ? "Enabled" : "Disabled"}
                </Badge>
              )}
              {skill.agentId && (
                <Badge variant="outline" className="border-zinc-700 text-zinc-400 text-xs">
                  {skill.agentId}
                </Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {skill.description && (
              <p className="text-xs text-zinc-400">{skill.description}</p>
            )}
            {!skill.description && (
              <pre className="font-mono text-xs text-zinc-500 leading-relaxed">
                {JSON.stringify(skill, null, 2)}
              </pre>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
