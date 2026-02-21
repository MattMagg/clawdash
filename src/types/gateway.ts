// --- Message content normalization ---
export interface ContentBlock {
  type: string;
  text?: string;
}

export type MessageContent = string | ContentBlock[] | Record<string, unknown>;

export interface ChatMessage {
  role: string;
  content?: MessageContent;
  text?: string;
  ts?: number;
}

// --- Agent ---
export interface Agent {
  id: string;
  name?: string;
  emoji?: string;
  model?: string;
  workspace?: string;
}

// --- Session ---
export interface SessionRow {
  key: string;
  kind: string;
  label?: string;
  displayName?: string;
  derivedTitle?: string;
  lastMessagePreview?: string;
  channel?: string;
  subject?: string;
  chatType?: string;
  origin?: SessionOrigin;
  updatedAt: number | null;
  sessionId?: string;
  spawnedBy?: string;
  spawnDepth?: number;
  thinkingLevel?: string;
  modelProvider?: string;
  model?: string;
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
  contextTokens?: number;
}

export interface SessionOrigin {
  label?: string;
  provider?: string;
  surface?: string;
  chatType?: string;
  from?: string;
  to?: string;
}

// --- Cron ---
export interface CronSchedule {
  kind: string;
  expr?: string;
  everyMs?: number;
  at?: string;
  tz?: string;
}

export interface CronJobState {
  lastStatus?: string | null;
  lastRunAtMs?: number;
  lastDurationMs?: number;
  nextRunAtMs?: number;
  consecutiveErrors?: number;
}

export interface CronJob {
  id: string;
  name: string;
  agentId: string;
  enabled: boolean;
  schedule: CronSchedule;
  state: CronJobState;
}

// --- Channel ---
export interface Channel {
  name: string;
  connected: boolean;
  agentId?: string;
}
