/**
 * tRPC Router Contract: system
 *
 * Procedures for gateway health, system status, configuration, and diagnostics.
 * All data sourced from the gateway singleton client.
 */

import { z } from "zod";

// --- Queries ---

/** system.health — Gateway connection status + hello payload snapshot */
export const healthOutput = z.object({
  connected: z.boolean(),
  snapshot: z.unknown().nullable(),
  server: z
    .object({
      version: z.string(),
      commit: z.string().optional(),
      host: z.string().optional(),
      connId: z.string(),
    })
    .nullable(),
  methods: z.array(z.string()),
  events: z.array(z.string()),
});

/** system.status — Full system status from `status` RPC */
// Output is opaque (gateway-defined), forwarded as-is.

/** system.models — Available model catalog from `models.list` RPC */
// Output is opaque (gateway-defined), forwarded as-is.

/** system.channels — Channel connectivity status */
export const channelsInput = z
  .object({
    probe: z.boolean().optional(),
  })
  .optional();

/** system.config — Read-only system configuration from `config.get` RPC */
// Output is opaque (full JSON config), forwarded as-is.

/** system.logs — Tail gateway logs */
export const logsInput = z
  .object({
    cursor: z.number().optional(),
    limit: z.number().min(1).max(5000).optional(),
  })
  .optional();
