"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc/react";
import { useGatewayHealth } from "@/hooks/use-gateway-health";
import { Button } from "@/components/ui/button";
import { MessageSquarePlus, Paperclip, ChevronDown, Check, X } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";

export default function NewSessionPage() {
  const [agentId, setAgentId] = useState("");
  const [message, setMessage] = useState("");

  // Real State Wiring for Pre-Session Configuration Form Updates
  const [model, setModel] = useState("");
  const [workflow, setWorkflow] = useState("");
  const [skill, setSkill] = useState("");
  const [thinkingLevel, setThinkingLevel] = useState("");
  const [attachments, setAttachments] = useState<File[]>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);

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
        setAttachments([]);
        router.push(`/sessions/${encodeURIComponent(variables.sessionKey)}`);
      },
    })
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setAttachments((prev) => [...prev, ...Array.from(e.target.files!)]);
    }
  };

  const handleCreate = async () => {
    if (!message.trim() || !agentId) return;
    const sessionKey = `agent:${agentId}:${Date.now()}`;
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
              base64: e.target?.result as string, // Extracts Data-URI string format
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
      workflow: workflow || undefined,
      skills: skill ? [skill] : undefined,
      attachments: filePayloads.length > 0 ? filePayloads : undefined,
    });
  };

  return (
    <div className="flex h-full flex-col items-center justify-center p-6 bg-zinc-950 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-3xl flex-col items-center text-center my-auto">
        <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-zinc-900 ring-1 ring-zinc-800 shadow-sm">
          <MessageSquarePlus className="h-8 w-8 text-zinc-400" />
        </div>
        <h1 className="mb-2 text-2xl font-semibold tracking-tight text-zinc-50">
          Start a New Session
        </h1>
        <p className="mb-8 max-w-md text-sm text-zinc-400">
          Configure your agent and send your first message to begin a new conversation.
        </p>

        <div className="w-full rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5 shadow-lg backdrop-blur-xl">

          {/* Configuration Grid */}
          <div className="mb-5 grid grid-cols-2 gap-4">

            {/* Agent Select */}
            <div className="flex flex-col gap-1.5 text-left">
              <label className="text-xs font-medium text-zinc-400 px-1">Agent</label>
              <div className="relative">
                <select
                  value={agentId}
                  onChange={(e) => setAgentId(e.target.value)}
                  className="w-full appearance-none rounded-xl border border-zinc-700/80 bg-zinc-900/50 px-4 py-2.5 text-sm text-zinc-200 outline-none transition-all focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500/50 hover:bg-zinc-800/50"
                  disabled={sendMutation.isPending}
                >
                  <option value="">Select an agent...</option>
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.emoji ? `${a.emoji} ` : ""}{a.name ?? a.id}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3 top-3 h-4 w-4 text-zinc-500 pointer-events-none" />
              </div>
            </div>

            {/* Model Select */}
            <div className="flex flex-col gap-1.5 text-left">
              <label className="text-xs font-medium text-zinc-400 px-1">Model Override</label>
              <div className="relative">
                <select
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  className="w-full appearance-none rounded-xl border border-zinc-700/80 bg-zinc-900/50 px-4 py-2.5 text-sm text-zinc-200 outline-none transition-all focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500/50 hover:bg-zinc-800/50"
                  disabled={sendMutation.isPending}
                >
                  <option value="">Agent Default</option>
                  <option value="sonnet-4.6">Claude 4.6 Sonnet</option>
                  <option value="opus-4.6">Claude 4.6 Opus</option>
                  <option value="haiku-4.5">Claude 4.5 Haiku</option>
                  <option value="gpt-5.2">GPT-5.2</option>
                  <option value="gpt-5.3-codex">GPT-5.3 Codex</option>
                </select>
                <ChevronDown className="absolute right-3 top-3 h-4 w-4 text-zinc-500 pointer-events-none" />
              </div>
            </div>

            {/* Workflow Select */}
            <div className="flex flex-col gap-1.5 text-left">
              <label className="text-xs font-medium text-zinc-400 px-1">Workflow Template</label>
              <div className="relative">
                <select
                  value={workflow}
                  onChange={(e) => setWorkflow(e.target.value)}
                  className="w-full appearance-none rounded-xl border border-zinc-700/80 bg-zinc-900/50 px-4 py-2.5 text-sm text-zinc-200 outline-none transition-all focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500/50 hover:bg-zinc-800/50"
                  disabled={sendMutation.isPending}
                >
                  <option value="">None applied</option>
                  <option value="scaffold">Scaffold New Project (/scaffold)</option>
                  <option value="pr-review">Pull Request Review (/pr-review)</option>
                  <option value="atomic-commit">Deploy Atomic Commit (/atomic-commit)</option>
                </select>
                <ChevronDown className="absolute right-3 top-3 h-4 w-4 text-zinc-500 pointer-events-none" />
              </div>
            </div>

            {/* Skills Map Select */}
            <div className="flex flex-col gap-1.5 text-left">
              <label className="text-xs font-medium text-zinc-400 px-1">Skill Profile</label>
              <div className="relative">
                <select
                  value={skill}
                  onChange={(e) => setSkill(e.target.value)}
                  className="w-full appearance-none rounded-xl border border-zinc-700/80 bg-zinc-900/50 px-4 py-2.5 text-sm text-zinc-200 outline-none transition-all focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500/50 hover:bg-zinc-800/50"
                  disabled={sendMutation.isPending}
                >
                  <option value="">Default toolkit</option>
                  <option value="web-tavily">Deep Web Search (Tavily)</option>
                  <option value="mcp-local">Local Filesystem (MCP)</option>
                  <option value="all">Full Tool Belt</option>
                </select>
                <ChevronDown className="absolute right-3 top-3 h-4 w-4 text-zinc-500 pointer-events-none" />
              </div>
            </div>

          </div>

          <input
            type="file"
            multiple
            className="hidden"
            ref={fileInputRef}
            onChange={handleFileChange}
          />

          {/* Main Input Area */}
          <div className="relative rounded-xl border border-zinc-700 bg-zinc-900/80 shadow-inner focus-within:border-zinc-500 focus-within:ring-1 focus-within:ring-zinc-500 transition-all flex flex-col">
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
              className="min-h-[140px] resize-none border-0 bg-transparent px-4 py-4 text-sm placeholder:text-zinc-500 focus-visible:ring-0 rounded-t-xl text-zinc-200"
              disabled={sendMutation.isPending}
            />

            {attachments.length > 0 && (
              <div className="flex flex-wrap gap-2 px-3 pb-3">
                {attachments.map((file, i) => (
                  <div key={i} className="flex items-center gap-1.5 bg-zinc-800/80 border border-zinc-700 rounded-md px-2 py-1 text-xs text-zinc-300">
                    <Paperclip className="h-3 w-3 text-zinc-500" />
                    <span className="truncate max-w-[150px]">{file.name}</span>
                    <button
                      onClick={() => setAttachments(a => a.filter((_, idx) => idx !== i))}
                      className="ml-1 text-zinc-500 hover:text-red-400 transition-colors"
                      aria-label="Remove attachment"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Input Action Bar */}
            <div className="flex items-center justify-between border-t border-zinc-800/60 bg-zinc-900/40 px-3 py-2 rounded-b-xl">
              <div className="flex items-center gap-2">

                {/* File Attachment Button */}
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="flex h-8 items-center justify-center rounded-lg px-2.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200 transition-colors"
                  aria-label="Attach file"
                  title="Attach folders or files"
                  disabled={sendMutation.isPending}
                >
                  <Paperclip className="h-4 w-4" />
                </button>

                <div className="h-4 w-px bg-zinc-800 mx-1"></div>

                {/* Reasoning Controls */}
                <div className="flex bg-zinc-900/50 p-0.5 rounded-lg border border-zinc-800">
                  {(["", "low", "medium", "high"] as const).map((level) => (
                    <button
                      key={level}
                      onClick={() => setThinkingLevel(level)}
                      disabled={sendMutation.isPending}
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

              {/* Submit Action */}
              <Button
                onClick={handleCreate}
                disabled={!message.trim() || !agentId || !canSend || sendMutation.isPending}
                className="h-8 shrink-0 rounded-lg bg-zinc-100 px-5 text-xs font-semibold text-zinc-900 transition-all hover:bg-zinc-300 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:hover:scale-100 shadow-[0_0_15px_rgba(255,255,255,0.1)]"
              >
                {sendMutation.isPending ? "Starting session..." : "Start Session"}
              </Button>
            </div>
          </div>

          {!canSend && (
            <p className="mt-3 text-xs text-red-400/80 text-left px-1">
              Gateway is disconnected or chat.send is unavailable.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
