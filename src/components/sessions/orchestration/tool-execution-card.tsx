import * as React from "react";
import { Wrench, CheckCircle2, ChevronDown, ChevronRight, XCircle } from "lucide-react";
import { ToolCallPayload } from "@/lib/normalize-content";
import { CodeBlock } from "@/components/ui/code-block";

interface Props {
    payload: ToolCallPayload;
    type: "tool_call" | "tool_result";
}

export function ToolExecutionCard({ payload, type }: Props) {
    const [isOpen, setIsOpen] = React.useState(false);
    const isResult = type === "tool_result";
    const hasError = !!payload.error;

    return (
        <div className="my-3 rounded-md border border-zinc-800 bg-zinc-950/50 overflow-hidden shadow-sm">
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="flex w-full items-center justify-between px-4 py-2 hover:bg-zinc-900/50 transition-colors text-left bg-zinc-900/30"
            >
                <div className="flex items-center gap-3">
                    {isResult ? (
                        hasError ? (
                            <XCircle className="h-4 w-4 text-red-500" />
                        ) : (
                            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                        )
                    ) : (
                        <Wrench className="h-4 w-4 text-amber-500" />
                    )}
                    <span className="text-xs font-mono text-zinc-300">
                        {payload.toolName || (isResult ? "Tool Result" : "Unknown Tool")}
                    </span>
                </div>
                <div className="flex items-center gap-2">
                    {!isOpen && !isResult && (
                        <span className="text-[10px] text-zinc-500 uppercase tracking-wider">Params hidden</span>
                    )}
                    <div className="text-zinc-500">
                        {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    </div>
                </div>
            </button>

            {isOpen && (
                <div className="px-4 py-3 bg-zinc-950/80 border-t border-zinc-800 flex flex-col gap-3">
                    {!isResult && payload.arguments && (
                        <div>
                            <div className="text-xs text-zinc-500 mb-1.5 uppercase tracking-wider font-semibold">Inputs</div>
                            <CodeBlock language="json" value={JSON.stringify(payload.arguments, null, 2)} />
                        </div>
                    )}

                    {isResult && payload.result && (
                        <div>
                            <div className="text-xs text-zinc-500 mb-1.5 uppercase tracking-wider font-semibold">Output</div>
                            <CodeBlock
                                language={typeof payload.result === "string" ? "text" : "json"}
                                value={typeof payload.result === "string" ? payload.result : JSON.stringify(payload.result, null, 2)}
                            />
                        </div>
                    )}

                    {hasError && (
                        <div className="text-sm text-red-400 bg-red-950/20 p-3 border border-red-900/30 rounded-md">
                            {payload.error}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
