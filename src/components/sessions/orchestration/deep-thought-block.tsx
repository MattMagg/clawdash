import * as React from "react";
import { Brain, ChevronRight, ChevronDown } from "lucide-react";
import { ThoughtPayload } from "@/lib/normalize-content";
import { cn } from "@/lib/utils";

interface Props {
    payload: ThoughtPayload;
}

export function DeepThoughtBlock({ payload }: Props) {
    const [isOpen, setIsOpen] = React.useState(false);

    return (
        <div className="my-3 rounded-md border border-zinc-800/60 bg-zinc-950/30 overflow-hidden">
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="flex w-full items-center justify-between px-4 py-2 hover:bg-zinc-900/50 transition-colors text-left"
            >
                <div className="flex items-center gap-2">
                    <Brain className="h-4 w-4 text-purple-400" />
                    <span className="text-xs font-mono text-purple-400">Agent Reasoning</span>
                    {payload.tokenCountEstimate && (
                        <span className="text-[10px] text-zinc-600 ml-2">~{payload.tokenCountEstimate} tokens</span>
                    )}
                </div>
                <div className="text-zinc-500">
                    {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                </div>
            </button>

            {isOpen && (
                <div className="px-4 py-3 bg-zinc-950/60 border-t border-zinc-800/60 text-sm text-zinc-400 italic leading-relaxed break-words whitespace-pre-wrap">
                    {payload.rawText}
                </div>
            )}
        </div>
    );
}
