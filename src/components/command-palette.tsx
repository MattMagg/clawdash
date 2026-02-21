"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc/react";
import {
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandSeparator,
} from "@/components/ui/command";

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const trpc = useTRPC();

  const { data: agentsData } = useQuery({
    ...trpc.agents.list.queryOptions(),
    enabled: open,
  });

  const { data: cronData } = useQuery({
    ...trpc.cron.list.queryOptions({ includeDisabled: true }),
    enabled: open,
  });

  const { data: sessionsData } = useQuery({
    ...trpc.sessions.list.queryOptions({
      limit: 20,
      includeDerivedTitles: true,
    }),
    enabled: open,
  });

  // Cmd+K / Ctrl+K to open
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  const navigate = useCallback(
    (path: string) => {
      setOpen(false);
      router.push(path);
    },
    [router]
  );

  const agents = agentsData?.agents ?? [];
  const cronJobs = (cronData ?? []) as Array<{
    id: string;
    name: string;
    agentId: string;
  }>;
  const sessions = (
    (sessionsData as { sessions?: Array<{ key: string; label?: string; derivedTitle?: string }> })
      ?.sessions ?? []
  );

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput placeholder="Search agents, sessions, cron jobs..." />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>

        <CommandGroup heading="Navigation">
          <CommandItem onSelect={() => navigate("/")}>Home</CommandItem>
          <CommandItem onSelect={() => navigate("/sessions")}>
            Sessions
          </CommandItem>
          <CommandItem onSelect={() => navigate("/cron")}>Cron</CommandItem>
          <CommandItem onSelect={() => navigate("/activity")}>
            Activity
          </CommandItem>
          <CommandItem onSelect={() => navigate("/system")}>System</CommandItem>
        </CommandGroup>

        {agents.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Agents">
              {agents.map((a) => (
                <CommandItem
                  key={a.id}
                  onSelect={() => navigate(`/sessions?agent=${a.id}`)}
                >
                  {a.emoji ? `${a.emoji} ` : ""}
                  {a.name ?? a.id}
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        {sessions.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Recent Sessions">
              {sessions.slice(0, 8).map((s) => (
                <CommandItem
                  key={s.key}
                  onSelect={() =>
                    navigate(`/sessions/${encodeURIComponent(s.key)}`)
                  }
                >
                  {s.label ?? s.derivedTitle ?? s.key}
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        {cronJobs.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Cron Jobs">
              {cronJobs.slice(0, 10).map((j) => (
                <CommandItem
                  key={j.id}
                  onSelect={() => navigate(`/cron?job=${j.id}`)}
                >
                  {j.name}
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}
      </CommandList>
    </CommandDialog>
  );
}
