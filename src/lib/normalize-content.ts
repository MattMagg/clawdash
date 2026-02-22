export type ParsedEventType =
  | "text"
  | "thought"
  | "tool_call"
  | "tool_result"
  | "delegation"
  | "approval"
  | "unknown";

export interface ParsedEvent {
  id: string;
  type: ParsedEventType;
  isPending?: boolean;
  timestampMs?: number;
  payload: unknown;
}

export interface ThoughtPayload {
  rawText: string;
  tokenCountEstimate?: number;
}

export interface ToolCallPayload {
  toolName: string;
  arguments: Record<string, unknown>;
  result?: string | Record<string, unknown>;
  error?: string;
}

export interface DelegationPayload {
  agentId: string;
  roleDescription: string;
  status: "spinning_up" | "active" | "completed";
  handoffSummary?: string;
  nestedEvents?: ParsedEvent[];
}

export interface ApprovalPayload {
  actionDescription: string;
  resolution?: "approved" | "rejected";
}

/**
 * Parses raw message content into an array of structured ParsedEvents.
 */
export function parseEvents(content: unknown, fallbackId: string = Math.random().toString(36).slice(2)): ParsedEvent[] {
  const events: ParsedEvent[] = [];

  const parseTextWithThoughts = (text: string) => {
    const parts = text.split(/(<think>[\s\S]*?<\/think>)/g);
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      if (!part) continue;
      if (part.startsWith("<think>") && part.endsWith("</think>")) {
        // Push the thought
        const thoughtText = part.slice(7, -8).trim();
        events.push({
          id: `${fallbackId}-thought-${i}`,
          type: "thought",
          payload: { rawText: thoughtText } as ThoughtPayload
        });
      } else if (part.trim()) {
        events.push({
          id: `${fallbackId}-text-${i}`,
          type: "text",
          payload: part
        });
      }
    }
  };

  if (content == null) return [];

  if (typeof content === "string") {
    parseTextWithThoughts(content);
    return events;
  }

  if (Array.isArray(content)) {
    content.forEach((block, idx) => {
      if (typeof block === "string") {
        parseTextWithThoughts(block);
      } else if (block && typeof block === "object") {
        const obj = block as Record<string, unknown>;
        if (obj.type === "tool_use") {
          events.push({
            id: (obj.id as string) || `${fallbackId}-tool-${idx}`,
            type: "tool_call",
            payload: {
              toolName: obj.name as string,
              arguments: (obj.input as Record<string, unknown>) || {},
            } as ToolCallPayload
          });
        } else if (obj.type === "tool_result") {
          events.push({
            id: (obj.tool_use_id as string) || `${fallbackId}-result-${idx}`,
            type: "tool_result",
            payload: {
              result: obj.content || obj,
            } as ToolCallPayload
          });
        } else if ("text" in obj) {
          parseTextWithThoughts(String(obj.text));
        } else if ("tool_calls" in obj && Array.isArray(obj.tool_calls)) {
          (obj.tool_calls as Array<Record<string, unknown>>).forEach((tc: Record<string, unknown>, tcIdx: number) => {
            const fn = tc.function as Record<string, unknown> | undefined;
            events.push({
              id: (tc.id as string) || `${fallbackId}-tool-${idx}-${tcIdx}`,
              type: "tool_call",
              payload: {
                toolName: (fn?.name as string) || "unknown",
                arguments: typeof fn?.arguments === 'string'
                  ? JSON.parse(fn.arguments)
                  : (fn?.arguments as Record<string, unknown>) || {}
              } as ToolCallPayload
            });
          });
        } else {
          events.push({
            id: `${fallbackId}-unknown-${idx}`,
            type: "unknown",
            payload: block
          });
        }
      }
    });
    return events;
  }

  if (typeof content === "object") {
    const obj = content as Record<string, unknown>;
    if ("text" in obj) {
      parseTextWithThoughts(String(obj.text));
      return events;
    }
    events.push({
      id: `${fallbackId}-unknown`,
      type: "unknown",
      payload: content
    });
    return events;
  }

  events.push({
    id: `${fallbackId}-text`,
    type: "text",
    payload: String(content)
  });

  return events;
}

/**
 * Legacy normalization stringify wrapper.
 */
export function normalizeContent(content: unknown): string {
  if (content == null) return "";
  if (typeof content === "string") return content;

  if (Array.isArray(content)) {
    return content
      .map((block) => {
        if (typeof block === "string") return block;
        if (block && typeof block === "object" && "text" in block) {
          return String((block as { text: unknown }).text ?? "");
        }
        return JSON.stringify(block);
      })
      .join("\n");
  }

  if (typeof content === "object") {
    if ("text" in content) {
      return String((content as { text: unknown }).text ?? "");
    }
    return JSON.stringify(content, null, 2);
  }

  return String(content);
}
