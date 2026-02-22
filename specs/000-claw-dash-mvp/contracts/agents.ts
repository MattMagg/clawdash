/**
 * tRPC Router Contract: agents
 *
 * Procedures for agent listing, file browsing, and skill inspection.
 * All data sourced from the gateway singleton client.
 */

import { z } from "zod";

// --- Queries ---

/** agents.list — All configured agents with metadata */
export const listOutput = z.object({
  defaultId: z.string(),
  mainKey: z.string(),
  scope: z.string(),
  agents: z.array(
    z.object({
      id: z.string(),
      name: z.string().optional(),
      workspace: z.string().optional(),
      emoji: z.string().optional(),
      default: z.boolean().optional(),
      model: z
        .union([
          z.string(),
          z.object({ primary: z.string().optional() }),
        ])
        .optional(),
    })
  ),
});

/** agents.files — File listing for a specific agent workspace */
export const filesInput = z.object({
  agentId: z.string(),
});

/** agents.skills — Installed skills status */
export const skillsInput = z
  .object({
    agentId: z.string().optional(),
  })
  .optional();
