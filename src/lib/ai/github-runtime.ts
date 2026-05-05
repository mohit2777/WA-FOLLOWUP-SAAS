import crypto from "crypto";

import { createLogger } from "@/lib/logging";

const GITHUB_MODELS_INFERENCE_BASE_URL = "https://models.github.ai/inference";
const GITHUB_MODELS_CATALOG_URL = "https://models.github.ai/catalog/models";
const GITHUB_MODELS_API_VERSION = "2026-03-10";
const COPILOT_TOKEN_URL = "https://api.github.com/copilot_internal/v2/token";
const DEFAULT_COPILOT_API_BASE_URL = "https://api.individual.githubcopilot.com";
const COPILOT_API_VERSION = "2025-04-01";
const COPILOT_EDITOR_VERSION = "vscode/1.96.2";
const COPILOT_EDITOR_PLUGIN_VERSION = "copilot-chat/0.35.0";
const COPILOT_USER_AGENT = "GitHubCopilotChat/0.26.7";
const COPILOT_REFRESH_MARGIN_MS = 5 * 60 * 1000;
const COPILOT_MIN_USABLE_TOKEN_MS = 30_000;
const COPILOT_NEGATIVE_CACHE_TTL_MS = 5 * 60 * 1000;
const DEFAULT_COPILOT_TOKEN_EXCHANGE_TIMEOUT_MS = 10_000;

type CachedCopilotRuntime = {
  runtime: GitHubRuntimeConfig;
  expiresAt: number;
};

export type GitHubRuntimeMode = "models" | "copilot";

export type GitHubRuntimeConfig = {
  mode: GitHubRuntimeMode;
  token: string;
  apiBaseUrl: string;
  catalogUrl: string;
  headers: Record<string, string>;
  source: "github_models_api" | "copilot_runtime_token" | "copilot_token_exchange";
};

export type GitHubRuntimePreference = "auto" | "copilot" | "models";

type GitHubCopilotHeaderMessage = {
  role?: unknown;
  content?: unknown;
};

const logger = createLogger({ component: "githubAiRuntime" });
const copilotRuntimeCache = new Map<string, CachedCopilotRuntime>();
const copilotNegativeCache = new Map<string, number>();

function trimOrNull(value: unknown) {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function readBoundedNumberEnv(
  name: string,
  fallback: number,
  min: number,
  max: number
) {
  const raw = process.env[name];
  if (!raw) {
    return fallback;
  }

  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) {
    logger.warn("resolveGitHubRuntime.invalidNumericEnv", {
      name,
      value: raw,
      fallback,
    });
    return fallback;
  }

  return Math.min(Math.max(parsed, min), max);
}

function getCopilotTokenExchangeTimeoutMs() {
  return readBoundedNumberEnv(
    "GITHUB_COPILOT_TOKEN_EXCHANGE_TIMEOUT_MS",
    readBoundedNumberEnv(
      "GITHUB_AUTH_TIMEOUT_MS",
      DEFAULT_COPILOT_TOKEN_EXCHANGE_TIMEOUT_MS,
      3_000,
      60_000
    ),
    3_000,
    60_000
  );
}

function hashToken(value: string) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function buildCopilotHeaders(includeJsonContentType: boolean) {
  return {
    Accept: "application/json",
    ...(includeJsonContentType ? { "Content-Type": "application/json" } : {}),
    "Editor-Version": COPILOT_EDITOR_VERSION,
    "Editor-Plugin-Version": COPILOT_EDITOR_PLUGIN_VERSION,
    "User-Agent": COPILOT_USER_AGENT,
    "X-Github-Api-Version": COPILOT_API_VERSION,
  } satisfies Record<string, string>;
}

function buildGitHubModelsHeaders(includeJsonContentType: boolean) {
  return {
    Accept: "application/vnd.github+json",
    ...(includeJsonContentType ? { "Content-Type": "application/json" } : {}),
    "X-GitHub-Api-Version": GITHUB_MODELS_API_VERSION,
  } satisfies Record<string, string>;
}

function resolveCopilotProxyHost(proxyEp: string): string | null {
  const trimmed = proxyEp.trim();
  if (!trimmed) {
    return null;
  }

  const urlText = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(urlText);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return null;
    }
    return url.hostname.trim().toLowerCase();
  } catch {
    return null;
  }
}

export function deriveCopilotApiBaseUrlFromToken(token: string) {
  const trimmed = token.trim();
  if (!trimmed) {
    return null;
  }

  const match = trimmed.match(/(?:^|;)\s*proxy-ep=([^;\s]+)/i);
  const proxyEp = match?.[1]?.trim();
  if (!proxyEp) {
    return null;
  }

  const proxyHost = resolveCopilotProxyHost(proxyEp);
  if (!proxyHost) {
    return null;
  }

  return `https://${proxyHost.replace(/^proxy\./i, "api.")}`;
}

function normalizeBaseUrl(url: string) {
  return url.replace(/\/+$/, "");
}

function containsGitHubCopilotImageContent(value: unknown): boolean {
  if (Array.isArray(value)) {
    return value.some((entry) => containsGitHubCopilotImageContent(entry));
  }

  if (!value || typeof value !== "object") {
    return false;
  }

  const record = value as Record<string, unknown>;
  return (
    record.type === "image" ||
    record.type === "input_image" ||
    record.type === "image_url" ||
    containsGitHubCopilotImageContent(record.content)
  );
}

export function buildGitHubCopilotDynamicHeaders(
  messages: GitHubCopilotHeaderMessage[]
) {
  const lastMessage = messages[messages.length - 1];
  const initiator = lastMessage?.role === "user" ? "user" : "agent";
  const hasImages = messages.some((message) =>
    containsGitHubCopilotImageContent(message?.content)
  );

  return {
    "Copilot-Integration-Id": "vscode-chat",
    "Openai-Organization": "github-copilot",
    "x-initiator": initiator,
    ...(hasImages ? { "Copilot-Vision-Request": "true" } : {}),
  } satisfies Record<string, string>;
}

function parseCopilotTokenResponse(value: unknown) {
  if (!value || typeof value !== "object") {
    throw new Error("Unexpected response from GitHub Copilot token endpoint.");
  }

  const token = trimOrNull((value as Record<string, unknown>).token);
  const rawExpiresAt = (value as Record<string, unknown>).expires_at;
  if (!token) {
    throw new Error("GitHub Copilot token exchange did not return a token.");
  }

  let expiresAtMs: number;
  if (typeof rawExpiresAt === "number" && Number.isFinite(rawExpiresAt)) {
    expiresAtMs =
      rawExpiresAt < 100_000_000_000 ? rawExpiresAt * 1000 : rawExpiresAt;
  } else if (typeof rawExpiresAt === "string" && rawExpiresAt.trim()) {
    const parsed = Number.parseInt(rawExpiresAt, 10);
    if (!Number.isFinite(parsed)) {
      throw new Error("GitHub Copilot token exchange returned an invalid expires_at.");
    }
    expiresAtMs = parsed < 100_000_000_000 ? parsed * 1000 : parsed;
  } else {
    throw new Error("GitHub Copilot token exchange did not return expires_at.");
  }

  return {
    token,
    expiresAtMs,
  };
}

function buildModelsRuntime(token: string): GitHubRuntimeConfig {
  return {
    mode: "models",
    token,
    apiBaseUrl: GITHUB_MODELS_INFERENCE_BASE_URL,
    catalogUrl: GITHUB_MODELS_CATALOG_URL,
    headers: buildGitHubModelsHeaders(true),
    source: "github_models_api",
  };
}

function buildCopilotRuntime(
  token: string,
  source: GitHubRuntimeConfig["source"]
): GitHubRuntimeConfig {
  const apiBaseUrl = normalizeBaseUrl(
    deriveCopilotApiBaseUrlFromToken(token) || DEFAULT_COPILOT_API_BASE_URL
  );

  return {
    mode: "copilot",
    token,
    apiBaseUrl,
    catalogUrl: `${apiBaseUrl}/models`,
    headers: buildCopilotHeaders(true),
    source,
  };
}

async function exchangeGitHubTokenForCopilotRuntime(rawToken: string) {
  const tokenHash = hashToken(rawToken);
  const now = Date.now();
  const cached = copilotRuntimeCache.get(tokenHash);
  if (cached && cached.expiresAt - now > COPILOT_REFRESH_MARGIN_MS) {
    return cached.runtime;
  }

  const retryAfter = copilotNegativeCache.get(tokenHash);
  if (retryAfter && retryAfter > now) {
    if (cached && cached.expiresAt - now > COPILOT_MIN_USABLE_TOKEN_MS) {
      logger.warn("resolveGitHubRuntime.usingCachedRuntimeDuringNegativeCache", {
        expiresInMs: cached.expiresAt - now,
      });
      return cached.runtime;
    }
    return null;
  }

  let response: Response;
  try {
    response = await fetchCopilotTokenExchange(rawToken);
  } catch (error) {
    if (cached && cached.expiresAt - Date.now() > COPILOT_MIN_USABLE_TOKEN_MS) {
      logger.warn("resolveGitHubRuntime.usingCachedRuntimeAfterExchangeError", {
        expiresInMs: cached.expiresAt - Date.now(),
        error: error instanceof Error ? error.message : String(error),
      });
      return cached.runtime;
    }
    throw error;
  }

  if (!response.ok) {
    copilotNegativeCache.set(tokenHash, now + COPILOT_NEGATIVE_CACHE_TTL_MS);
    logger.warn("resolveGitHubRuntime.copilotExchangeSkipped", {
      status: response.status,
    });
    if (cached && cached.expiresAt - Date.now() > COPILOT_MIN_USABLE_TOKEN_MS) {
      logger.warn("resolveGitHubRuntime.usingCachedRuntimeAfterExchangeFailure", {
        status: response.status,
        expiresInMs: cached.expiresAt - Date.now(),
      });
      return cached.runtime;
    }
    return null;
  }

  const result = parseCopilotTokenResponse(await response.json());
  const runtime = buildCopilotRuntime(result.token, "copilot_token_exchange");
  copilotRuntimeCache.set(tokenHash, {
    runtime,
    expiresAt: result.expiresAtMs,
  });
  copilotNegativeCache.delete(tokenHash);
  return runtime;
}

async function fetchCopilotTokenExchange(rawToken: string) {
  const maxAttempts = 2;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const response = await fetch(COPILOT_TOKEN_URL, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${rawToken}`,
          ...buildCopilotHeaders(false),
        },
        cache: "no-store",
        signal: AbortSignal.timeout(getCopilotTokenExchangeTimeoutMs()),
      });

      if (attempt < maxAttempts && isTransientHttpStatus(response.status)) {
        await delay(300 * attempt);
        continue;
      }

      return response;
    } catch (error) {
      lastError = error;
      if (attempt >= maxAttempts || !isTransientCopilotExchangeError(error)) {
        throw error;
      }
      await delay(300 * attempt);
    }
  }

  throw lastError;
}

function isTransientHttpStatus(status: number) {
  return (
    status === 408 ||
    status === 409 ||
    status === 425 ||
    status === 429 ||
    status >= 500
  );
}

function isTransientCopilotExchangeError(error: unknown) {
  const message =
    error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();

  return (
    message.includes("fetch failed") ||
    message.includes("timeout") ||
    message.includes("timed out") ||
    message.includes("econnreset") ||
    message.includes("etimedout") ||
    message.includes("temporarily unavailable")
  );
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function resolveGitHubRuntime(
  apiKey: string,
  preference: GitHubRuntimePreference = "auto"
) {
  const trimmed = trimOrNull(apiKey);
  if (!trimmed) {
    throw new Error("GitHub credentials are required.");
  }

  const directCopilotBaseUrl = deriveCopilotApiBaseUrlFromToken(trimmed);
  if (directCopilotBaseUrl && preference !== "models") {
    return buildCopilotRuntime(trimmed, "copilot_runtime_token");
  }

  if (preference !== "models") {
    const exchangedRuntime = await exchangeGitHubTokenForCopilotRuntime(trimmed).catch(
      (error) => {
        logger.warn("resolveGitHubRuntime.copilotExchangeFailed", {
          error: error instanceof Error ? error.message : String(error),
        });
        return null;
      }
    );
    if (exchangedRuntime) {
      return exchangedRuntime;
    }
  }

  if (preference === "copilot") {
    throw new Error(
      "This GitHub credential could not be resolved to a Copilot runtime token. Reconnect GitHub Copilot from Settings or use a Copilot-enabled GitHub account."
    );
  }

  return buildModelsRuntime(trimmed);
}

export function normalizeGitHubRuntimeModelId(
  model: string | null | undefined,
  runtime: GitHubRuntimeConfig,
  kind: "chat" | "embedding"
) {
  const trimmed = trimOrNull(model);
  if (!trimmed) {
    return runtime.mode === "copilot"
      ? kind === "embedding"
        ? "text-embedding-3-small"
        : "gpt-5-mini"
      : kind === "embedding"
        ? "openai/text-embedding-3-small"
        : "openai/gpt-5-mini";
  }

  if (runtime.mode !== "copilot") {
    return trimmed;
  }

  return trimmed.replace(/^[^/]+\//, "");
}

export function isGitHubCopilotAnthropicModel(
  model: string | null | undefined
) {
  const normalized = trimOrNull(model)?.toLowerCase();
  return Boolean(normalized?.startsWith("claude"));
}
