"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc/react";
import { useGatewayHealth } from "@/hooks/use-gateway-health";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

import { Textarea } from "@/components/ui/textarea";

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
    <div className="bg-zinc-950 pb-6 pt-2 px-4">
      <div className="mx-auto max-w-3xl">
        {mutationError && (
          <div className="mb-2 flex items-center gap-2 rounded-md border border-red-500/20 bg-red-500/10 px-3 py-2">
            <span className="text-xs text-red-400">{mutationError}</span>
            <button
              onClick={() => setMutationError(null)}
              className="ml-auto text-xs text-zinc-500 hover:text-zinc-300"
            >
              dismiss
            </button>
          </div>
        )}

        <div className="relative flex flex-col gap-2 rounded-2xl border border-zinc-700 bg-zinc-900/60 p-2 shadow-sm focus-within:border-zinc-500 focus-within:ring-1 focus-within:ring-zinc-500 transition-all">
          <Textarea
            value={message}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setMessage(e.target.value)}
            onKeyDown={(e: React.KeyboardEvent<HTMLTextAreaElement>) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder={
              isOffline
                ? "Gateway disconnected"
                : canSend
                  ? "Message agent..."
                  : "chat.send unavailable"
            }
            disabled={!canSend || sendMutation.isPending}
            className="min-h-[60px] max-h-[200px] border-0 bg-transparent px-3 py-3 text-sm text-zinc-200 shadow-none resize-none placeholder:text-zinc-500 focus-visible:ring-0 outline-none"
          />

          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-1">
              {/* Session config controls */}
              {canPatch && (
                <>
                  <GatedButton
                    onClick={() =>
                      patchMutation.mutate({
                        key: sessionKey,
                        thinkingLevel: "low",
                      })
                    }
                    disabled={patchMutation.isPending}
                    available={canPatch}
                    label="Basic"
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
                    label="Deep Think"
                    unavailableReason="sessions.patch not available"
                  />
                </>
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

            <GatedButton
              onClick={handleSend}
              disabled={!message.trim() || sendMutation.isPending}
              available={canSend}
              label={sendMutation.isPending ? "Sending..." : "Send"}
              unavailableReason={isOffline ? "Gateway disconnected" : "chat.send method not available"}
              className="bg-zinc-100 text-zinc-900 hover:bg-zinc-300 rounded-lg px-4 border-0 font-medium h-8"
            />
          </div>
        </div>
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
  className,
}: {
  onClick: () => void;
  disabled?: boolean;
  available: boolean;
  label: string;
  variant?: "outline" | "destructive";
  unavailableReason: string;
  className?: string;
}) {
  if (!available) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            disabled
            className={cn("opacity-40 cursor-not-allowed", className)}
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
        variant === "outline" && "border-zinc-700 text-zinc-300 hover:bg-zinc-800",
        className
      )}
    >
      {label}
    </Button>
  );
}
