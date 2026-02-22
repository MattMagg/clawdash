import * as React from "react";
import { ShieldAlert, CheckCircle2, XCircle } from "lucide-react";
import { ApprovalPayload } from "@/lib/normalize-content";

interface Props {
    payload: ApprovalPayload;
}

export function HitlApprovalCard({ payload }: Props) {
    const isResolved = !!payload.resolution;
    const isApproved = payload.resolution === "approved";

    return (
        <div className="my-4 rounded-lg border border-amber-900/50 bg-amber-950/20 overflow-hidden shadow-sm">
            <div className="flex items-center justify-between px-4 py-3 bg-amber-950/40 border-b border-amber-900/50">
                <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-md bg-amber-500/20 text-amber-500 ring-1 ring-inset ring-amber-500/30">
                        <ShieldAlert className="h-4 w-4" />
                    </div>
                    <div>
                        <div className="text-sm font-medium text-amber-500">
                            Approval Required
                        </div>
                    </div>
                </div>
                <div>
                    {isResolved ? (
                        isApproved ? (
                            <div className="flex items-center gap-2 text-xs text-emerald-500 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20">
                                <CheckCircle2 className="h-3 w-3" /> Approved
                            </div>
                        ) : (
                            <div className="flex items-center gap-2 text-xs text-red-500 bg-red-500/10 px-2.5 py-1 rounded-full border border-red-500/20">
                                <XCircle className="h-3 w-3" /> Rejected
                            </div>
                        )
                    ) : (
                        <div className="flex items-center gap-2 text-xs text-amber-500 bg-amber-500/10 px-2.5 py-1 rounded-full border border-amber-500/20 animate-pulse">
                            Waiting for user
                        </div>
                    )}
                </div>
            </div>

            <div className="px-4 py-3 text-sm text-zinc-300">
                {payload.actionDescription}
            </div>

            {!isResolved && (
                <div className="px-4 py-3 bg-black/20 border-t border-amber-900/30 flex gap-3">
                    <button className="flex-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white py-1.5 text-xs font-medium transition-colors">
                        Approve
                    </button>
                    <button className="flex-1 rounded-md border border-red-900/50 hover:bg-red-950 text-red-500 py-1.5 text-xs font-medium transition-colors">
                        Reject
                    </button>
                </div>
            )}
        </div>
    );
}
