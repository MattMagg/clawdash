/**
 * Normalize message content from gateway.
 * Handles: string, array of blocks [{type:"text", text:"..."}], objects, null/undefined.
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
