import type { Prisma, WhatsAppConfig } from "@prisma/client";

import { prisma } from "@/lib/db";
import { createLogger } from "@/lib/logging";

const META_GRAPH_VERSION = process.env.META_GRAPH_VERSION || "v21.0";
const META_GRAPH_URL = `https://graph.facebook.com/${META_GRAPH_VERSION}`;
const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

const logger = createLogger({ component: "whatsappTokenRenewal" });

type MetaTokenDebugData = {
  app_id?: string;
  application?: string;
  data_access_expires_at?: number;
  expires_at?: number;
  is_valid?: boolean;
  issued_at?: number;
  scopes?: string[];
  type?: string;
  user_id?: string;
};

type MetaTokenExchangeResult = {
  access_token?: string;
  token_type?: string;
  expires_in?: number;
};

type RenewalSource =
  | "cron_due"
  | "settings_save"
  | "embedded_signup"
  | "manual_check";

export type WhatsAppTokenRenewalResult = {
  workspaceId: string;
  configId: string;
  status:
    | "VALID"
    | "RENEWED"
    | "NON_EXPIRING"
    | "MISSING_CREDENTIALS"
    | "MISSING_TOKEN"
    | "INVALID"
    | "FAILED"
    | "SKIPPED";
  message: string;
  renewed: boolean;
  expiresAt: Date | null;
  checkedAt: Date;
  renewedAt: Date | null;
};

export async function renewDueWhatsAppAccessTokens(options: {
  limit?: number;
  source?: RenewalSource;
  now?: Date;
} = {}) {
  const now = options.now || new Date();
  const limit = clampNumber(options.limit ?? 10, 1, 50);
  const staleCheckCutoff = new Date(now.getTime() - getCheckIntervalMs());

  const configs = await prisma.whatsAppConfig.findMany({
    where: {
      isActive: true,
      provider: "META",
      AND: [{ accessToken: { not: null } }, { accessToken: { not: "" } }],
      OR: [
        { accessTokenLastCheckedAt: null },
        { accessTokenLastCheckedAt: { lte: staleCheckCutoff } },
      ],
    },
    orderBy: { id: "asc" },
    take: limit,
  });

  const results: WhatsAppTokenRenewalResult[] = [];
  let renewed = 0;
  let failed = 0;
  let skipped = 0;

  for (const config of configs) {
    try {
      const result = await checkAndRenewWhatsAppAccessToken(config, {
        source: options.source || "cron_due",
        now,
      });
      results.push(result);

      if (result.renewed) {
        renewed++;
      } else if (result.status === "FAILED" || result.status === "INVALID") {
        failed++;
      } else {
        skipped++;
      }
    } catch (error) {
      failed++;
      logger.error("whatsapp.tokenRenewal.unhandledError", {
        workspaceId: config.workspaceId,
        whatsappConfigId: config.id,
        error,
      });
    }
  }

  return {
    scanned: configs.length,
    renewed,
    failed,
    skipped,
    results,
  };
}

export async function checkAndRenewWhatsAppAccessToken(
  config: WhatsAppConfig,
  options: {
    source?: RenewalSource;
    now?: Date;
    forceExchange?: boolean;
    createInformationalLog?: boolean;
  } = {},
): Promise<WhatsAppTokenRenewalResult> {
  const now = options.now || new Date();
  const source = options.source || "manual_check";
  if (config.provider === "YCLOUD") {
    return {
      workspaceId: config.workspaceId,
      configId: config.id,
      status: "SKIPPED",
      message: "YCloud WhatsApp uses an API key and does not need Meta token renewal.",
      renewed: false,
      expiresAt: null,
      checkedAt: now,
      renewedAt: null,
    };
  }
  const appId = trimOrNull(config.metaAppId);
  const appSecret = trimOrNull(config.webhookSecret);
  const accessToken = trimOrNull(config.accessToken);

  if (!accessToken) {
    await updateRenewalState(config.id, {
      accessTokenLastCheckedAt: now,
      accessTokenRenewalStatus: "MISSING_TOKEN",
      accessTokenRenewalError: "Meta access token is missing.",
    });
    return {
      workspaceId: config.workspaceId,
      configId: config.id,
      status: "MISSING_TOKEN",
      message: "Meta access token is missing.",
      renewed: false,
      expiresAt: null,
      checkedAt: now,
      renewedAt: null,
    };
  }

  if (!appId || !appSecret) {
    const message =
      "Meta app ID and app secret are required before the backend can check or renew the access token.";
    await updateRenewalState(config.id, {
      accessTokenLastCheckedAt: now,
      accessTokenRenewalStatus: "MISSING_CREDENTIALS",
      accessTokenRenewalError: message,
    });
    if (options.createInformationalLog) {
      await createRenewalLog({
        config,
        status: "SKIPPED",
        action: source,
        message,
        metadata: { graphVersion: META_GRAPH_VERSION },
      });
    }
    return {
      workspaceId: config.workspaceId,
      configId: config.id,
      status: "MISSING_CREDENTIALS",
      message,
      renewed: false,
      expiresAt: null,
      checkedAt: now,
      renewedAt: null,
    };
  }

  let debugData: MetaTokenDebugData;
  try {
    debugData = await debugMetaAccessToken({
      accessToken,
      appId,
      appSecret,
    });
  } catch (error) {
    const message = `Meta token check failed: ${getErrorMessage(error)}`;
    await updateRenewalState(config.id, {
      accessTokenLastCheckedAt: now,
      accessTokenRenewalStatus: "FAILED",
      accessTokenRenewalError: message,
    });
    await createRenewalLog({
      config,
      status: "FAILED",
      action: source,
      message,
      previousExpiresAt: config.accessTokenExpiresAt,
      metadata: { graphVersion: META_GRAPH_VERSION },
    });
    return {
      workspaceId: config.workspaceId,
      configId: config.id,
      status: "FAILED",
      message,
      renewed: false,
      expiresAt: config.accessTokenExpiresAt,
      checkedAt: now,
      renewedAt: null,
    };
  }

  const tokenType = debugData.type || null;
  const expiresAt = epochSecondsToDate(debugData.expires_at);

  if (debugData.is_valid === false) {
    const message = "Meta reports the saved WhatsApp access token is invalid.";
    await updateRenewalState(config.id, {
      accessTokenExpiresAt: expiresAt,
      accessTokenLastCheckedAt: now,
      accessTokenRenewalStatus: "INVALID",
      accessTokenRenewalError: message,
    });
    await createRenewalLog({
      config,
      status: "FAILED",
      action: source,
      message,
      previousExpiresAt: config.accessTokenExpiresAt,
      nextExpiresAt: expiresAt,
      metadata: { graphVersion: META_GRAPH_VERSION, tokenType },
    });
    return {
      workspaceId: config.workspaceId,
      configId: config.id,
      status: "INVALID",
      message,
      renewed: false,
      expiresAt,
      checkedAt: now,
      renewedAt: null,
    };
  }

  if (!expiresAt) {
    const message = "Meta reports this token has no expiry, so renewal was not needed.";
    await updateRenewalState(config.id, {
      accessTokenExpiresAt: null,
      accessTokenLastCheckedAt: now,
      accessTokenRenewalStatus: "NON_EXPIRING",
      accessTokenRenewalError: null,
    });
    if (
      options.createInformationalLog &&
      config.accessTokenRenewalStatus !== "NON_EXPIRING"
    ) {
      await createRenewalLog({
        config,
        status: "SKIPPED",
        action: source,
        message,
        metadata: { graphVersion: META_GRAPH_VERSION, tokenType },
      });
    }
    return {
      workspaceId: config.workspaceId,
      configId: config.id,
      status: "NON_EXPIRING",
      message,
      renewed: false,
      expiresAt: null,
      checkedAt: now,
      renewedAt: null,
    };
  }

  const dueForRenewal =
    options.forceExchange ||
    expiresAt.getTime() <= now.getTime() + getRenewalWindowMs();

  if (!dueForRenewal) {
    const message = "Meta token is valid and not close to expiry.";
    await updateRenewalState(config.id, {
      accessTokenExpiresAt: expiresAt,
      accessTokenLastCheckedAt: now,
      accessTokenRenewalStatus: "VALID",
      accessTokenRenewalError: null,
    });
    return {
      workspaceId: config.workspaceId,
      configId: config.id,
      status: "VALID",
      message,
      renewed: false,
      expiresAt,
      checkedAt: now,
      renewedAt: null,
    };
  }

  try {
    const exchange = await exchangeForLongLivedMetaToken({
      accessToken,
      appId,
      appSecret,
    });
    const nextToken = trimOrNull(exchange.access_token);
    if (!nextToken) {
      throw new Error("Meta did not return a replacement access token.");
    }

    let nextExpiresAt =
      typeof exchange.expires_in === "number" && exchange.expires_in > 0
        ? new Date(now.getTime() + exchange.expires_in * 1000)
        : null;

    try {
      const nextDebugData = await debugMetaAccessToken({
        accessToken: nextToken,
        appId,
        appSecret,
      });
      nextExpiresAt =
        epochSecondsToDate(nextDebugData.expires_at) || nextExpiresAt;
    } catch (error) {
      logger.warn("whatsapp.tokenRenewal.postExchangeDebugFailed", {
        workspaceId: config.workspaceId,
        whatsappConfigId: config.id,
        error,
      });
    }

    await prisma.whatsAppConfig.update({
      where: { id: config.id },
      data: {
        accessToken: nextToken,
        accessTokenExpiresAt: nextExpiresAt,
        accessTokenLastCheckedAt: now,
        accessTokenLastRenewedAt: now,
        accessTokenRenewalStatus: "RENEWED",
        accessTokenRenewalError: null,
      },
    });
    const message = nextExpiresAt
      ? "Meta access token renewed successfully."
      : "Meta access token renewed successfully; Meta did not report an expiry.";
    await createRenewalLog({
      config,
      status: "RENEWED",
      action: source,
      message,
      previousExpiresAt: expiresAt,
      nextExpiresAt,
      metadata: {
        graphVersion: META_GRAPH_VERSION,
        tokenType,
        expiresInSeconds:
          typeof exchange.expires_in === "number" ? exchange.expires_in : null,
      },
    });

    logger.info("whatsapp.tokenRenewal.renewed", {
      workspaceId: config.workspaceId,
      whatsappConfigId: config.id,
      previousExpiresAt: expiresAt,
      nextExpiresAt,
      source,
    });

    return {
      workspaceId: config.workspaceId,
      configId: config.id,
      status: "RENEWED",
      message,
      renewed: true,
      expiresAt: nextExpiresAt,
      checkedAt: now,
      renewedAt: now,
    };
  } catch (error) {
    const message = `Meta token renewal failed: ${getErrorMessage(error)}`;
    await updateRenewalState(config.id, {
      accessTokenExpiresAt: expiresAt,
      accessTokenLastCheckedAt: now,
      accessTokenRenewalStatus: "FAILED",
      accessTokenRenewalError: message,
    });
    await createRenewalLog({
      config,
      status: "FAILED",
      action: source,
      message,
      previousExpiresAt: expiresAt,
      metadata: { graphVersion: META_GRAPH_VERSION, tokenType },
    });
    return {
      workspaceId: config.workspaceId,
      configId: config.id,
      status: "FAILED",
      message,
      renewed: false,
      expiresAt,
      checkedAt: now,
      renewedAt: null,
    };
  }
}

async function debugMetaAccessToken(input: {
  accessToken: string;
  appId: string;
  appSecret: string;
}) {
  const url = new URL(`${META_GRAPH_URL}/debug_token`);
  url.searchParams.set("input_token", input.accessToken);
  url.searchParams.set("access_token", `${input.appId}|${input.appSecret}`);

  const result = await fetchMetaJson<{ data?: MetaTokenDebugData }>(url);
  return result.data || {};
}

async function exchangeForLongLivedMetaToken(input: {
  accessToken: string;
  appId: string;
  appSecret: string;
}) {
  const url = new URL(`${META_GRAPH_URL}/oauth/access_token`);
  url.searchParams.set("grant_type", "fb_exchange_token");
  url.searchParams.set("client_id", input.appId);
  url.searchParams.set("client_secret", input.appSecret);
  url.searchParams.set("fb_exchange_token", input.accessToken);

  return fetchMetaJson<MetaTokenExchangeResult>(url);
}

async function fetchMetaJson<T>(url: URL): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch(url, {
      method: "GET",
      cache: "no-store",
      signal: controller.signal,
    });
    const payload = await response.json().catch(() => null);

    if (!response.ok) {
      throw new Error(formatMetaError(payload, response.status));
    }

    return payload as T;
  } finally {
    clearTimeout(timeout);
  }
}

function formatMetaError(payload: unknown, status: number) {
  if (payload && typeof payload === "object" && "error" in payload) {
    const error = (payload as { error?: { message?: string; code?: unknown; type?: string } })
      .error;
    return [
      error?.message || "Meta Graph API request failed",
      `status ${status}`,
      error?.code ? `code ${String(error.code)}` : "",
      error?.type ? `type ${error.type}` : "",
    ]
      .filter(Boolean)
      .join(" | ");
  }

  return `Meta Graph API request failed with status ${status}`;
}

async function updateRenewalState(
  id: string,
  data: {
    accessTokenExpiresAt?: Date | null;
    accessTokenLastCheckedAt?: Date | null;
    accessTokenLastRenewedAt?: Date | null;
    accessTokenRenewalStatus?: string | null;
    accessTokenRenewalError?: string | null;
  },
) {
  await prisma.whatsAppConfig.update({
    where: { id },
    data,
  });
}

async function createRenewalLog(input: {
  config: WhatsAppConfig;
  status: string;
  action: string;
  message: string;
  previousExpiresAt?: Date | null;
  nextExpiresAt?: Date | null;
  metadata?: Prisma.InputJsonObject;
}) {
  await prisma.whatsAppTokenRenewalLog.create({
    data: {
      workspaceId: input.config.workspaceId,
      whatsappConfigId: input.config.id,
      status: input.status,
      action: input.action,
      message: input.message,
      previousExpiresAt: input.previousExpiresAt || null,
      nextExpiresAt: input.nextExpiresAt || null,
      metadata: input.metadata || undefined,
    },
  });
}

function getRenewalWindowMs() {
  return getPositiveEnvNumber("META_TOKEN_RENEWAL_WINDOW_DAYS", 14) * DAY_MS;
}

function getCheckIntervalMs() {
  return getPositiveEnvNumber("META_TOKEN_CHECK_INTERVAL_HOURS", 24) * HOUR_MS;
}

function getPositiveEnvNumber(name: string, fallback: number) {
  const raw = Number(process.env[name]);
  return Number.isFinite(raw) && raw > 0 ? raw : fallback;
}

function epochSecondsToDate(value: unknown) {
  return typeof value === "number" && value > 0
    ? new Date(value * 1000)
    : null;
}

function clampNumber(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, Math.round(value)));
}

function trimOrNull(value: unknown) {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error || "");
}
