/**
 * tRPC Router Contract: cron
 *
 * Procedures for cron job listing, run history, manual trigger, and
 * enable/disable toggle.
 */

import { z } from "zod";

// --- Queries ---

/** cron.list — All cron jobs with current state */
export const listInput = z
  .object({
    includeDisabled: z.boolean().optional(),
  })
  .optional();

/** cron.runs — Run history for a specific job */
export const runsInput = z.object({
  id: z.string(),
  limit: z.number().min(1).max(5000).optional(),
});

// --- Mutations ---

/** cron.run — Manually trigger a cron job */
export const runInput = z.object({
  id: z.string(),
  mode: z.enum(["due", "force"]).optional(),
});

/** cron.toggle — Enable or disable a cron job */
export const toggleInput = z.object({
  id: z.string(),
  enabled: z.boolean(),
});
