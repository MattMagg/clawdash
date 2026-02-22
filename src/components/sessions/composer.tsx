"use client";

import { useState, useRef, useContext } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc/react";
import { useGatewayHealth } from "@/hooks/use-gateway-health";
import { SessionStreamContext } from "@/hooks/use-session-stream";
import { Button } from "@/components/ui/button";
import { Paperclip, ChevronDown, X, Square } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";


export function Composer({ sessionKey }: { sessionKey: string }) {
    const [message, setMessage] = useState("");
    const [model, setModel] = useState("");
    const [thinkingLevel, setThinkingLevel] = useState("");
    const [attachments, setAttachments] = useState<File[]>([]);
    const [mutationError, setMutationError] = useState<string | null>(null);

    const fileInputRef = useRef<HTMLInputElement>(null);
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const { isOffline, hasMethod } = useGatewayHealth();
    const streamCtx = useContext(SessionStreamContext);
    const isStreaming = streamCtx?.state.isStreaming;

    const canSend = !isOffline && hasMethod("chat.send");
    const canAbort = !isOffline && hasMethod("chat.abort");

    const sendMutation = useMutation(
        trpc.sessions.send.mutationOptions({
            onSuccess: () => {
                setMessage("");
                setAttachments([]);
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

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) {
            addFiles(Array.from(e.target.files));
        }
    };

    const addFiles = (files: File[]) => {
        const validFiles: File[] = [];
        const maxSizeBytes = 20 * 1024 * 1024; // 20MB

        files.forEach((file) => {
            if (file.size > maxSizeBytes) {
                // T014: 20MB client-side rejection toast
                alert(`File ${file.name} exceeds the 20MB limit and will not be attached.`);
            } else {
                validFiles.push(file);
            }
        });

        setAttachments((prev) => {
            const combined = [...prev, ...validFiles];
            if (combined.length > 5) {
                alert("Maximum of 5 attachments allowed.");
                return combined.slice(0, 5);
            }
            return combined;
        });
    };

    const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        if (e.dataTransfer.files) {
            addFiles(Array.from(e.dataTransfer.files));
        }
    };

    const handleSend = async () => {
        if (!message.trim() || !canSend) return;
        const idempotencyKey = crypto.randomUUID();

        // Process files
        const filePayloads = await Promise.all(
            attachments.map(async (f) => {
                return new Promise<{ name: string; type: string; size: number; base64: string }>((resolve) => {
                    const reader = new FileReader();
                    reader.onload = (e) => {
                        resolve({
                            name: f.name,
                            type: f.type,
                            size: f.size,
                            base64: e.target?.result as string,
                        });
                    };
                    reader.readAsDataURL(f);
                });
            })
        );

        sendMutation.mutate({
            sessionKey,
            message: message.trim(),
            idempotencyKey,
            model: model || undefined,
            thinkingLevel: thinkingLevel || undefined,
            attachments: filePayloads.length > 0 ? filePayloads : undefined,
        });
    };

    const handleAbort = () => {
        if (!canAbort) return;
        abortMutation.mutate({ sessionKey });
    };

    const isPending = sendMutation.isPending || abortMutation.isPending;

    return (
        <div className="bg-zinc-950 px-4 pb-6 pt-2">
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

                <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={handleDrop}
                    className="relative flex flex-col gap-0 rounded-2xl border border-zinc-700 bg-zinc-900/60 shadow-inner focus-within:border-zinc-500 focus-within:ring-1 focus-within:ring-zinc-500 transition-all"
                >
                    {/* Top Bar: Model Override Dropdown */}
                    <div className="flex px-3 py-2 border-b border-zinc-800/60 bg-zinc-900/40 rounded-t-2xl">
                        <div className="relative inline-block w-48">
                            <select
                                value={model}
                                onChange={(e) => setModel(e.target.value)}
                                className="w-full appearance-none rounded-md border border-transparent bg-transparent px-2 py-1 text-xs text-zinc-400 outline-none transition-all hover:bg-zinc-800 hover:text-zinc-200 focus:bg-zinc-800 focus:text-zinc-200"
                                disabled={isPending || isStreaming}
                            >
                                <option value="">Default Model</option>
                                <option value="sonnet-4.6">Claude 4.6 Sonnet</option>
                                <option value="opus-4.6">Claude 4.6 Opus</option>
                                <option value="haiku-4.5">Claude 4.5 Haiku</option>
                                <option value="gpt-5.2">GPT-5.2</option>
                                <option value="gpt-5.3-codex">GPT-5.3 Codex</option>
                            </select>
                            <ChevronDown className="absolute right-1 top-1.5 h-3 w-3 text-zinc-500 pointer-events-none" />
                        </div>
                    </div>

                    <Textarea
                        ref={textareaRef}
                        value={message}
                        onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setMessage(e.target.value)}
                        onKeyDown={(e: React.KeyboardEvent<HTMLTextAreaElement>) => {
                            if (e.key === "Enter" && !e.shiftKey && !e.metaKey) {
                                e.preventDefault();
                                handleSend();
                            } else if (e.key === "Enter" && e.metaKey) {
                                e.preventDefault();
                                handleSend();
                            } else if (e.key === "Escape") {
                                textareaRef.current?.blur();
                            }
                        }}
                        placeholder={
                            isOffline
                                ? "Gateway disconnected"
                                : canSend
                                    ? "Message agent... (Cmd+Enter to force send, Shift+Enter for newline)"
                                    : "chat.send unavailable"
                        }
                        disabled={!canSend || isPending || isStreaming}
                        className="min-h-[60px] max-h-[300px] resize-none border-0 bg-transparent px-4 py-3 text-sm text-zinc-200 shadow-none placeholder:text-zinc-500 focus-visible:ring-0 outline-none"
                    />

                    <input
                        type="file"
                        multiple
                        className="hidden"
                        ref={fileInputRef}
                        onChange={handleFileChange}
                    />

                    {attachments.length > 0 && (
                        <div className="flex flex-wrap gap-2 px-3 pb-3">
                            {attachments.map((file, i) => (
                                <div key={i} className="flex items-center gap-1.5 bg-zinc-800/80 border border-zinc-700 rounded-md px-2 py-1 text-xs text-zinc-300">
                                    <Paperclip className="h-3 w-3 text-zinc-500" />
                                    <span className="truncate max-w-[150px]">{file.name}</span>
                                    <button
                                        onClick={() => setAttachments((a) => a.filter((_, idx) => idx !== i))}
                                        className="ml-1 text-zinc-500 hover:text-red-400 transition-colors"
                                        aria-label="Remove attachment"
                                        disabled={isPending || isStreaming}
                                    >
                                        <X className="h-3 w-3" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* Action Bar */}
                    <div className="flex items-center justify-between border-t border-zinc-800/60 bg-zinc-900/40 px-3 py-2 rounded-b-2xl">
                        <div className="flex items-center gap-2">
                            <button
                                onClick={() => fileInputRef.current?.click()}
                                className="flex h-8 items-center justify-center rounded-lg px-2.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200 transition-colors"
                                aria-label="Attach file"
                                title="Attach files (Max 20MB)"
                                disabled={isPending || isStreaming}
                            >
                                <Paperclip className="h-4 w-4" />
                            </button>

                            <div className="h-4 w-px bg-zinc-800 mx-1"></div>

                            {/* Thinking Level segmented control */}
                            <div className="flex bg-zinc-900/50 p-0.5 rounded-lg border border-zinc-800">
                                {(["", "low", "medium", "high"] as const).map((level) => (
                                    <button
                                        key={level}
                                        onClick={() => setThinkingLevel(level)}
                                        disabled={isPending || isStreaming}
                                        className={`flex h-7 items-center px-3 rounded-md text-xs font-medium transition-all ${thinkingLevel === level
                                            ? "bg-indigo-500/20 text-indigo-300 ring-1 ring-indigo-500/30"
                                            : "text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800/50"
                                            }`}
                                    >
                                        {level === "" ? "Default" : level.charAt(0).toUpperCase() + level.slice(1)}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {isStreaming ? (
                            <Button
                                onClick={handleAbort}
                                disabled={!canAbort || abortMutation.isPending}
                                variant="destructive"
                                className="h-8 shrink-0 rounded-lg px-4 text-xs font-semibold"
                            >
                                <Square className="h-3 w-3 mr-1.5 fill-current" />
                                Stop
                            </Button>
                        ) : (
                            <Button
                                onClick={handleSend}
                                disabled={!message.trim() || !canSend || isPending}
                                className="h-8 shrink-0 rounded-lg bg-zinc-100 px-5 text-xs font-semibold text-zinc-900 transition-all hover:bg-zinc-300 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:hover:scale-100 shadow-[0_0_15px_rgba(255,255,255,0.1)]"
                            >
                                {sendMutation.isPending ? "Sending..." : "Send"}
                            </Button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
