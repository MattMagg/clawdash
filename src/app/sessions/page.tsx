"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc/react";
import { useGatewayHealth } from "@/hooks/use-gateway-health";
import { Button } from "@/components/ui/button";
import { MessageSquarePlus } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";

export default function NewSessionPage() {
  const [agentId, setAgentId] = useState("");
  const [message, setMessage] = useState("");
  const router = useRouter();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const { isOffline, hasMethod } = useGatewayHealth();

  const { data: agentsData } = useQuery(trpc.agents.list.queryOptions());
  const agents = agentsData?.agents ?? [];

  const canSend = !isOffline && hasMethod("chat.send");

  const sendMutation = useMutation(
    trpc.sessions.send.mutationOptions({
      onSuccess: (_data, variables) => {
        queryClient.invalidateQueries({ queryKey: trpc.sessions.list.queryKey() });
        setMessage("");
        router.push(`/sessions/${encodeURIComponent(variables.sessionKey)}`);
      },
    })
  );

  const handleCreate = () => {
    if (!message.trim() || !agentId) return;
    const sessionKey = `agent:${agentId}:${Date.now()}`;
    const idempotencyKey = crypto.randomUUID();
    sendMutation.mutate({
      sessionKey,
      message: message.trim(),
      idempotencyKey,
    });
  };

  return (
    <div className="flex h-full flex-col items-center justify-center p-6 bg-zinc-950">
      <div className="mx-auto flex w-full max-w-2xl flex-col items-center text-center">
        <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-zinc-900 ring-1 ring-zinc-800">
          <MessageSquarePlus className="h-8 w-8 text-zinc-400" />
        </div>
        <h1 className="mb-2 text-2xl font-semibold tracking-tight text-zinc-50">
          Start a New Session
        </h1>
        <p className="mb-8 max-w-md text-sm text-zinc-400">
          Select an agent and send your first message to begin a new conversation.
        </p>

        <div className="w-full rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 shadow-sm">
          <div className="mb-4">
            <select
              value={agentId}
              onChange={(e) => setAgentId(e.target.value)}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-sm text-zinc-200 outline-none focus:border-zinc-500 focus:ring-1 focus:ring-zinc-500"
            >
              <option value="">Select an agent...</option>
              {agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.emoji ? `${a.emoji} ` : ""}{a.name ?? a.id}
                </option>
              ))}
            </select>
          </div>

          <div className="relative">
            <Textarea
              value={message}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setMessage(e.target.value)}
              onKeyDown={(e: React.KeyboardEvent<HTMLTextAreaElement>) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleCreate();
                }
              }}
              placeholder="What can I help you with?"
              className="min-h-[120px] resize-none border-zinc-700 bg-zinc-900 pb-12 pt-4 text-base placeholder:text-zinc-500 focus-visible:ring-1 focus-visible:ring-zinc-600 rounded-lg text-zinc-200"
            />
            <div className="absolute bottom-3 right-3 flex items-center justify-end">
              <Button
                onClick={handleCreate}
                disabled={!message.trim() || !agentId || !canSend || sendMutation.isPending}
                className="h-8 shrink-0 rounded-md bg-zinc-100 px-4 text-xs font-medium text-zinc-900 transition-colors hover:bg-zinc-300 disabled:opacity-50"
              >
                {sendMutation.isPending ? "Starting..." : "Start Session"}
              </Button>
            </div>
          </div>
          {!canSend && (
            <p className="mt-3 text-xs text-red-400/80 text-left">
              Gateway is disconnected or chat.send is unavailable.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
