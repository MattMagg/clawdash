"use client";

import { CodeBlock } from "@/components/ui/code-block";
import { AlertTriangle } from "lucide-react";

interface UnknownPayloadCardProps {
    payload: unknown;
}

export function UnknownPayloadCard({ payload }: UnknownPayloadCardProps) {
    return (
        <div className="my-2 p-3 bg-red-950/10 rounded-md border border-red-900/30 w-full max-w-full overflow-hidden">
            <div className="text-xs text-red-500/80 mb-2 font-semibold uppercase tracking-wider flex items-center gap-2">
                <AlertTriangle className="h-3.5 w-3.5" />
                Unrecognized Payload
            </div>
            <div className="text-zinc-300 text-sm overflow-x-auto">
                <CodeBlock language="json" value={JSON.stringify(payload, null, 2)} />
            </div>
        </div>
    );
}
