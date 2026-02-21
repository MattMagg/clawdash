/**
 * tRPC Router Contract: sessions
 *
 * Procedures for session listing, transcript viewing, message sending,
 * aborting, and config patching. Token usage is computed client-side
 * (sessions.usage does not exist as a gateway method).
 */

import { z } from "zod";

// --- Queries ---

/** sessions.list — All sessions across all agents with optional filters */
export const listInput = z
  .object({
    limit: z.number().optional(),
    activeMinutes: z.number().optional(),
    includeGlobal: z.boolean().optional(),
    includeDerivedTitles: z.boolean().optional(),
    includeLastMessage: z.boolean().optional(),
    agentId: z.string().optional(),
    search: z.string().optional(),
    spawnedBy: z.string().optional(),
  })
  .optional();

/** sessions.preview — Preview metadata for specific session keys */
export const previewInput = z.object({
  keys: z.array(z.string()).min(1),
  limit: z.number().optional(),
});

/** sessions.history — Chat transcript for a session (via chat.history RPC) */
export const historyInput = z.object({
  sessionKey: z.string(),
  limit: z.number().min(1).max(1000).optional(),
});

/** sessions.usage — Token usage aggregated client-side from sessions.list */
export const usageInput = z
  .object({
    agentId: z.string().optional(),
  })
  .optional();

export const usageOutput = z.object({
  totalInput: z.number(),
  totalOutput: z.number(),
  totalTokens: z.number(),
  sessionCount: z.number(),
  byModel: z.array(
    z.object({
      model: z.string(),
      input: z.number(),
      output: z.number(),
      count: z.number(),
    })
  ),
});

// --- Mutations ---

/** sessions.send — Send a message into a session (via chat.send RPC) */
export const sendInput = z.object({
  sessionKey: z.string(),
  message: z.string(),
  label: z.string().optional(),
});

/** sessions.abort — Abort a running session (via chat.abort RPC) */
export const abortInput = z.object({
  sessionKey: z.string(),
  runId: z.string().optional(),
});

/** sessions.patch — Update session config (model, thinking, label) */
export const patchInput = z.object({
  key: z.string(),
  label: z.string().optional(),
  thinkingLevel: z.string().optional(),
  model: z.string().optional(),
});
