"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc/react";
import { useGatewayHealth } from "@/hooks/use-gateway-health";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

interface ControlsBarProps {
  sessionKey: string;
}

export function ControlsBar({ sessionKey }: ControlsBarProps) {
  const [message, setMessage] = useState("");
  const [mutationError, setMutationError] = useState<string | null>(null);
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const { isOffline, hasMethod } = useGatewayHealth();
  const canSend = !isOffline && hasMethod("chat.send");
  const canAbort = !isOffline && hasMethod("chat.abort");
  const canPatch = !isOffline && hasMethod("sessions.patch");

  const sendMutation = useMutation(
    trpc.sessions.send.mutationOptions({
      onSuccess: () => {
        setMessage("");
        setMutationError(null);
        queryClient.invalidateQueries({ queryKey: trpc.sessions.history.queryKey() });
      },
      onError: (err) => {
        setMutationError(err.message ?? "Failed to send message");
      },
    })
  );

  const abortMutation = useMutation(
    trpc.sessions.abort.mutationOptions({
      onSuccess: () => {
        setMutationError(null);
        queryClient.invalidateQueries({ queryKey: trpc.sessions.history.queryKey() });
      },
      onError: (err) => {
        setMutationError(err.message ?? "Failed to abort session");
      },
    })
  );

  const patchMutation = useMutation(
    trpc.sessions.patch.mutationOptions({
      onSuccess: () => {
        setMutationError(null);
        queryClient.invalidateQueries({ queryKey: trpc.sessions.list.queryKey() });
      },
      onError: (err) => {
        setMutationError(err.message ?? "Failed to update session");
      },
    })
  );

  const handleSend = () => {
    if (!message.trim() || !canSend) return;
    const idempotencyKey = crypto.randomUUID();
    sendMutation.mutate({ sessionKey, message: message.trim(), idempotencyKey });
  };

  const handleAbort = () => {
    if (!canAbort) return;
    abortMutation.mutate({ sessionKey });
  };

  return (
    <div className="border-t border-zinc-800 bg-zinc-900/50">
      {mutationError && (
        <div className="flex items-center gap-2 border-b border-red-500/20 bg-red-500/5 px-3 py-1.5">
          <span className="text-xs text-red-400">{mutationError}</span>
          <button
            onClick={() => setMutationError(null)}
            className="ml-auto text-xs text-zinc-500 hover:text-zinc-300"
          >
            dismiss
          </button>
        </div>
      )}
      <div className="flex items-center gap-2 p-3">
        {/* Message input + Send */}
        <div className="flex flex-1 items-center gap-2">
          <Input
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSend()}
            placeholder={
              isOffline
                ? "Gateway disconnected"
                : canSend
                  ? "Send a message..."
                  : "chat.send unavailable"
            }
            disabled={!canSend || sendMutation.isPending}
            className="bg-zinc-900 border-zinc-700 text-zinc-200 placeholder:text-zinc-600"
          />
          <GatedButton
            onClick={handleSend}
            disabled={!message.trim() || sendMutation.isPending}
            available={canSend}
            label="Send"
            unavailableReason={isOffline ? "Gateway disconnected" : "chat.send method not available"}
          />
        </div>

        {/* Session config controls */}
        {canPatch && (
          <div className="flex items-center gap-1 border-l border-zinc-700 pl-2">
            <GatedButton
              onClick={() =>
                patchMutation.mutate({
                  key: sessionKey,
                  thinkingLevel: "low",
                })
              }
              disabled={patchMutation.isPending}
              available={canPatch}
              label="Low Thinking"
              unavailableReason="sessions.patch not available"
            />
            <GatedButton
              onClick={() =>
                patchMutation.mutate({
                  key: sessionKey,
                  thinkingLevel: "high",
                })
              }
              disabled={patchMutation.isPending}
              available={canPatch}
              label="High Thinking"
              unavailableReason="sessions.patch not available"
            />
          </div>
        )}

        {/* Abort */}
        <GatedButton
          onClick={handleAbort}
          disabled={abortMutation.isPending}
          available={canAbort}
          label="Abort"
          variant="destructive"
          unavailableReason={isOffline ? "Gateway disconnected" : "chat.abort method not available"}
        />
      </div>
    </div>
  );
}

function GatedButton({
  onClick,
  disabled,
  available,
  label,
  variant = "outline",
  unavailableReason,
}: {
  onClick: () => void;
  disabled?: boolean;
  available: boolean;
  label: string;
  variant?: "outline" | "destructive";
  unavailableReason: string;
}) {
  if (!available) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            disabled
            className="opacity-40 cursor-not-allowed"
          >
            {label}
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          <p className="text-xs">{unavailableReason}</p>
        </TooltipContent>
      </Tooltip>
    );
  }

  return (
    <Button
      variant={variant === "destructive" ? "destructive" : "outline"}
      size="sm"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        variant === "outline" && "border-zinc-700 text-zinc-300 hover:bg-zinc-800"
      )}
    >
      {label}
    </Button>
  );
}
