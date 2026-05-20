type LogLevel = "debug" | "info" | "warn" | "error";

interface LogEntry {
  level: LogLevel;
  message: string;
  timestamp: string;
  workspaceId?: string;
  agentId?: string;
  conversationId?: string;
  channel?: string;
  durationMs?: number;
  error?: string;
  [key: string]: unknown;
}

/**
 * Structured JSON logger.
 * In production, pipe stdout to Axiom, Better Stack, or Datadog.
 * In development, outputs pretty-printed for readability.
 */
function log(level: LogLevel, message: string, meta: Omit<LogEntry, "level" | "message" | "timestamp"> = {}) {
  const entry: LogEntry = {
    level,
    message,
    timestamp: new Date().toISOString(),
    ...meta,
  };

  if (process.env.NODE_ENV === "development") {
    const prefix = { debug: "🔍", info: "ℹ️", warn: "⚠️", error: "❌" }[level];
    console[level === "debug" ? "log" : level](
      `${prefix} [${entry.timestamp}] ${message}`,
      Object.keys(meta).length > 0 ? meta : ""
    );
  } else {
    // Production: structured JSON — pipe to log aggregator
    process.stdout.write(JSON.stringify(entry) + "\n");
  }
}

export const logger = {
  debug: (message: string, meta?: Omit<LogEntry, "level" | "message" | "timestamp">) =>
    log("debug", message, meta),
  info: (message: string, meta?: Omit<LogEntry, "level" | "message" | "timestamp">) =>
    log("info", message, meta),
  warn: (message: string, meta?: Omit<LogEntry, "level" | "message" | "timestamp">) =>
    log("warn", message, meta),
  error: (message: string, meta?: Omit<LogEntry, "level" | "message" | "timestamp">) =>
    log("error", message, meta),
};
