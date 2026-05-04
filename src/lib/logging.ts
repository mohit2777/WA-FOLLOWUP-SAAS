import crypto from "crypto";

import { redactSensitiveText } from "@/lib/redaction";

type LogLevel = "debug" | "info" | "warn" | "error";

type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

type LogContext = Record<string, unknown>;

const LEVEL_PRIORITY: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

const SENSITIVE_KEYS = [
  "authorization",
  "apiKey",
  "accessToken",
  "refreshToken",
  "secret",
  "signature",
  "token",
  "webhookSecret",
  "appSecret",
];

function resolveLogLevel(): LogLevel {
  const raw = (process.env.LOG_LEVEL || "").toLowerCase();
  if (raw === "debug" || raw === "info" || raw === "warn" || raw === "error") {
    return raw;
  }

  return process.env.NODE_ENV === "production" ? "info" : "debug";
}

const ACTIVE_LEVEL = resolveLogLevel();

function shouldLog(level: LogLevel) {
  return LEVEL_PRIORITY[level] >= LEVEL_PRIORITY[ACTIVE_LEVEL];
}

function truncateString(value: string) {
  if (value.length <= 800) {
    return value;
  }

  return `${value.slice(0, 800)}…(${value.length} chars)`;
}

function isSensitiveKey(key: string) {
  const normalized = key.toLowerCase();
  return SENSITIVE_KEYS.some((candidate) =>
    normalized.includes(candidate.toLowerCase())
  );
}

function maskPhone(value: string) {
  if (value.length <= 4) {
    return "****";
  }

  return `${"*".repeat(Math.max(0, value.length - 4))}${value.slice(-4)}`;
}

function maskEmail(value: string) {
  const [localPart, domain] = value.split("@");
  if (!localPart || !domain) {
    return value;
  }

  const visibleLocal =
    localPart.length <= 2
      ? `${localPart[0] || "*"}*`
      : `${localPart.slice(0, 2)}***`;

  return `${visibleLocal}@${domain}`;
}

function serializeError(error: Error) {
  return {
    name: error.name,
    message: error.message,
    stack:
      process.env.LOG_STACKS === "false"
        ? undefined
        : error.stack?.split("\n").slice(0, 12).join("\n"),
  };
}

function sanitizeValue(
  value: unknown,
  key?: string,
  depth = 0
): JsonValue | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (value === null) {
    return null;
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (value instanceof Error) {
    return sanitizeValue(serializeError(value), key, depth);
  }

  if (typeof value === "bigint") {
    return value.toString();
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return value;
  }

  if (typeof value === "string") {
    if (key && isSensitiveKey(key)) {
      return "[REDACTED]";
    }

    const normalizedKey = key?.toLowerCase() || "";
    if (normalizedKey.includes("phone")) {
      return maskPhone(value);
    }

    if (normalizedKey.includes("email")) {
      return maskEmail(value);
    }

    return truncateString(redactSensitiveText(value));
  }

  if (Array.isArray(value)) {
    if (depth >= 3) {
      return [`[array:${value.length}]`];
    }

    return value
      .slice(0, 25)
      .map((entry) => sanitizeValue(entry, key, depth + 1) ?? null);
  }

  if (typeof value === "object") {
    if (depth >= 4) {
      return "[object]" as JsonValue;
    }

    const output: Record<string, JsonValue> = {};
    for (const [entryKey, entryValue] of Object.entries(
      value as Record<string, unknown>
    )) {
      const sanitized = sanitizeValue(entryValue, entryKey, depth + 1);
      if (sanitized !== undefined) {
        output[entryKey] = sanitized;
      }
    }
    return output;
  }

  return String(value);
}

function sanitizeObject(value: LogContext | undefined) {
  const sanitized = sanitizeValue(value || {});
  if (sanitized && typeof sanitized === "object" && !Array.isArray(sanitized)) {
    return sanitized as Record<string, JsonValue>;
  }

  return {};
}

function buildPayload(
  level: LogLevel,
  event: string,
  context: LogContext,
  data?: LogContext
) {
  const payload = {
    timestamp: new Date().toISOString(),
    level,
    event,
    ...sanitizeObject(context),
    ...sanitizeObject(data),
  };

  return payload;
}

function emit(level: LogLevel, event: string, context: LogContext, data?: LogContext) {
  if (!shouldLog(level)) {
    return;
  }

  const payload = buildPayload(level, event, context, data);
  const line = JSON.stringify(payload);

  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export function createCorrelationId(prefix = "log") {
  return `${prefix}_${crypto.randomUUID()}`;
}

export function createLogger(baseContext: LogContext = {}) {
  return {
    child(context: LogContext) {
      return createLogger({ ...baseContext, ...context });
    },
    debug(event: string, data?: LogContext) {
      emit("debug", event, baseContext, data);
    },
    info(event: string, data?: LogContext) {
      emit("info", event, baseContext, data);
    },
    warn(event: string, data?: LogContext) {
      emit("warn", event, baseContext, data);
    },
    error(event: string, error?: unknown, data?: LogContext) {
      emit("error", event, baseContext, {
        ...(data || {}),
        ...(error !== undefined ? { error } : {}),
      });
    },
    startTimer(event: string, data?: LogContext) {
      const startedAt = Date.now();
      emit("debug", `${event}.start`, baseContext, data);

      return {
        success(extra?: LogContext) {
          emit("info", `${event}.success`, baseContext, {
            durationMs: Date.now() - startedAt,
            ...(data || {}),
            ...(extra || {}),
          });
        },
        fail(error: unknown, extra?: LogContext) {
          emit("error", `${event}.error`, baseContext, {
            durationMs: Date.now() - startedAt,
            ...(data || {}),
            ...(extra || {}),
            error,
          });
        },
      };
    },
  };
}
