"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc/react";
import { useGatewayHealth } from "@/hooks/use-gateway-health";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Plus } from "lucide-react";

export function NewSessionDialog() {
  const [open, setOpen] = useState(false);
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
        setOpen(false);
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
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          disabled={!canSend}
          className="border-zinc-700 text-zinc-300 hover:bg-zinc-800"
        >
          <Plus className="mr-1 h-4 w-4" />
          New Session
        </Button>
      </DialogTrigger>
      <DialogContent className="border-zinc-800 bg-zinc-900">
        <DialogHeader>
          <DialogTitle className="text-zinc-100">New Session</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-4 pt-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              Agent
            </label>
            <select
              value={agentId}
              onChange={(e) => setAgentId(e.target.value)}
              className="w-full rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-200"
            >
              <option value="">Select an agent...</option>
              {agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.emoji ? `${a.emoji} ` : ""}{a.name ?? a.id}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              Message
            </label>
            <Input
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleCreate()}
              placeholder="Type your first message..."
              className="bg-zinc-900 border-zinc-700 text-zinc-200"
            />
          </div>
          <Button
            onClick={handleCreate}
            disabled={!message.trim() || !agentId || sendMutation.isPending}
            className="w-full"
          >
            {sendMutation.isPending ? "Creating..." : "Create Session"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
