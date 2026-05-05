import { prisma } from "@/lib/db";
import { isNonProduction } from "@/lib/mock-mode";
import { createLogger } from "@/lib/logging";
import { normalizeChatModelForProvider } from "@/lib/ai/model-defaults";
import {
  decryptGitHubRefreshToken,
  encryptGitHubRefreshToken,
  isGitHubTokenExpired,
  refreshGitHubModelsUserAccessToken,
  shouldRefreshGitHubToken,
} from "@/lib/github-models-auth";

import type { LLMProvider } from "@/lib/ai/llm";

type AIConfigRuntimeShape = {
  provider?: string | null;
  apiKey?: string | null;
  model?: string | null;
  embeddingProvider?: string | null;
  embeddingApiKey?: string | null;
  embeddingModel?: string | null;
  githubModelsAccessToken?: string | null;
  githubModelsRefreshTokenCiphertext?: string | null;
  githubModelsUserLogin?: string | null;
  githubModelsTokenExpiresAt?: Date | null;
  githubModelsRefreshTokenExpiresAt?: Date | null;
} | null;

const logger = createLogger({ component: "chatRuntimeConfig" });
const GITHUB_RUNTIME_TOKEN_SELECT = {
  provider: true,
  apiKey: true,
  embeddingApiKey: true,
  githubModelsAccessToken: true,
  githubModelsRefreshTokenCiphertext: true,
  githubModelsUserLogin: true,
  githubModelsTokenExpiresAt: true,
  githubModelsRefreshTokenExpiresAt: true,
} as const;

function trimOrNull(value: unknown) {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function normalizeChatProvider(value: unknown): LLMProvider {
  if (
    value === "ANTHROPIC" ||
    value === "GEMINI" ||
    value === "GITHUB" ||
    value === "GITHUB_MODELS" ||
    value === "GROQ" ||
    value === "OPENROUTER"
  ) {
    return value;
  }

  return "OPENAI";
}

function getChatEnvApiKey(provider: LLMProvider) {
  switch (provider) {
    case "ANTHROPIC":
      return trimOrNull(process.env.ANTHROPIC_API_KEY);
    case "GEMINI":
      return (
        trimOrNull(process.env.GEMINI_API_KEY) ||
        trimOrNull(process.env.GOOGLE_API_KEY)
      );
    case "GROQ":
      return trimOrNull(process.env.GROQ_API_KEY);
    case "OPENROUTER":
      return trimOrNull(process.env.OPENROUTER_API_KEY);
    case "OPENAI":
      return trimOrNull(process.env.OPENAI_API_KEY);
    default:
      return null;
  }
}

function getChatEnvLabel(provider: LLMProvider) {
  switch (provider) {
    case "ANTHROPIC":
      return "ANTHROPIC_API_KEY";
    case "GEMINI":
      return "GEMINI_API_KEY or GOOGLE_API_KEY";
    case "GROQ":
      return "GROQ_API_KEY";
    case "OPENROUTER":
      return "OPENROUTER_API_KEY";
    case "OPENAI":
      return "OPENAI_API_KEY";
    default:
      return "provider-specific API key";
  }
}

function hasGitHubRuntimeFields(config: AIConfigRuntimeShape) {
  if (!config) {
    return false;
  }

  return (
    Object.prototype.hasOwnProperty.call(config, "githubModelsAccessToken") ||
    Object.prototype.hasOwnProperty.call(
      config,
      "githubModelsRefreshTokenCiphertext"
    ) ||
    Object.prototype.hasOwnProperty.call(config, "githubModelsTokenExpiresAt") ||
    Object.prototype.hasOwnProperty.call(
      config,
      "githubModelsRefreshTokenExpiresAt"
    )
  );
}

function readManualGitHubToken(
  config: AIConfigRuntimeShape,
  usage: "chat" | "embedding",
  storedAccessToken?: string | null
) {
  if (!config) {
    return null;
  }

  const manualToken =
    usage === "embedding"
      ? trimOrNull(config.embeddingApiKey) ||
        (config.provider === "GITHUB" ? trimOrNull(config.apiKey) : null)
      : trimOrNull(config.apiKey);

  if (!manualToken || manualToken === storedAccessToken) {
    return null;
  }

  return manualToken;
}

function readUsableStoredGitHubToken(config: AIConfigRuntimeShape) {
  const token = trimOrNull(config?.githubModelsAccessToken);
  if (!token) {
    return null;
  }

  if (!config?.githubModelsTokenExpiresAt) {
    return token;
  }

  return isGitHubTokenExpired(config.githubModelsTokenExpiresAt) ? null : token;
}

function isRefreshTokenExpired(config: AIConfigRuntimeShape) {
  return Boolean(
    config?.githubModelsRefreshTokenExpiresAt &&
      config.githubModelsRefreshTokenExpiresAt.getTime() <= Date.now()
  );
}

function formatDate(value: Date | null | undefined) {
  return value ? value.toISOString() : null;
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

async function loadLatestGitHubRuntimeTokenState(workspaceId: string) {
  return prisma.aIConfig.findUnique({
    where: { workspaceId },
    select: GITHUB_RUNTIME_TOKEN_SELECT,
  });
}

export async function loadAIConfigForRuntime(
  workspaceId: string,
  aiConfig?: AIConfigRuntimeShape
) {
  if (aiConfig !== undefined && hasGitHubRuntimeFields(aiConfig)) {
    return aiConfig;
  }

  return prisma.aIConfig.findUnique({
    where: { workspaceId },
    select: {
      provider: true,
      apiKey: true,
      model: true,
      embeddingProvider: true,
      embeddingApiKey: true,
      embeddingModel: true,
      githubModelsAccessToken: true,
      githubModelsRefreshTokenCiphertext: true,
      githubModelsUserLogin: true,
      githubModelsTokenExpiresAt: true,
      githubModelsRefreshTokenExpiresAt: true,
    },
  });
}

export async function resolveChatConfig(
  workspaceId: string,
  aiConfig?: AIConfigRuntimeShape
) {
  const config = await loadAIConfigForRuntime(workspaceId, aiConfig);
  const provider = normalizeChatProvider(config?.provider);
  const model = normalizeChatModelForProvider(provider, config?.model);

  if (provider === "GITHUB") {
    const apiKey = await resolveGitHubModelsAccessToken(
      workspaceId,
      config,
      "chat"
    );

    logger.info("resolveChatConfig.resolved", {
      workspaceId,
      provider,
      model,
      keySource: "github_copilot_connection_or_token",
      hasStoredApiKey: Boolean(trimOrNull(config?.apiKey)),
      hasGitHubAccessToken: Boolean(trimOrNull(config?.githubModelsAccessToken)),
      hasGitHubRefreshToken: Boolean(
        trimOrNull(config?.githubModelsRefreshTokenCiphertext)
      ),
    });

    return {
      provider,
      apiKey,
      model,
    };
  }

  if (provider === "GITHUB_MODELS") {
    const workspaceApiKey = trimOrNull(config?.apiKey);
    const apiKey =
      workspaceApiKey || (isNonProduction() ? "mock_github_models" : null);

    logger.info("resolveChatConfig.resolved", {
      workspaceId,
      provider,
      model,
      keySource: workspaceApiKey
        ? "workspace_ai_config"
        : isNonProduction()
          ? "mock"
          : "missing",
      hasStoredApiKey: Boolean(workspaceApiKey),
    });

    if (!apiKey) {
      throw new Error(
        "GitHub Models credentials are required before this workspace can use chat completions. Paste a GitHub Models token in Settings -> AI."
      );
    }

    return {
      provider,
      apiKey,
      model,
    };
  }

  const workspaceApiKey = trimOrNull(config?.apiKey);
  const envApiKey = getChatEnvApiKey(provider);
  const apiKey =
    workspaceApiKey ||
    envApiKey ||
    (isNonProduction() ? `mock_${provider.toLowerCase()}` : null);

  logger.info("resolveChatConfig.resolved", {
    workspaceId,
    provider,
    model,
    keySource: workspaceApiKey
      ? "workspace_ai_config"
      : envApiKey
        ? "environment"
        : isNonProduction()
          ? "mock"
          : "missing",
    hasStoredApiKey: Boolean(workspaceApiKey),
    hasEnvApiKey: Boolean(envApiKey),
  });

  if (!apiKey) {
    throw new Error(
      `${provider} API credentials are required before this workspace can use chat completions. Save a provider key in Settings -> AI or set ${getChatEnvLabel(
        provider
      )}.`
    );
  }

  return {
    provider,
    apiKey,
    model,
  };
}

export async function resolveGitHubModelsAccessToken(
  workspaceId: string,
  aiConfig: AIConfigRuntimeShape,
  usage: "chat" | "embedding"
) {
  let config = aiConfig || {};
  let storedAccessToken = trimOrNull(config.githubModelsAccessToken);
  let manualToken = readManualGitHubToken(config, usage, storedAccessToken);

  if (storedAccessToken && !shouldRefreshGitHubToken(config.githubModelsTokenExpiresAt)) {
    return storedAccessToken;
  }

  if (
    storedAccessToken &&
    !config.githubModelsRefreshTokenCiphertext &&
    !config.githubModelsTokenExpiresAt
  ) {
    return storedAccessToken;
  }

  if (
    storedAccessToken &&
    !config.githubModelsRefreshTokenCiphertext &&
    !isGitHubTokenExpired(config.githubModelsTokenExpiresAt)
  ) {
    logger.warn("resolveGitHubModelsAccessToken.usingUnrefreshableStoredAccessToken", {
      workspaceId,
      usage,
      accessTokenExpiresAt: formatDate(config.githubModelsTokenExpiresAt),
    });
    return storedAccessToken;
  }

  if (storedAccessToken || config.githubModelsRefreshTokenCiphertext) {
    const latestConfig = await loadLatestGitHubRuntimeTokenState(workspaceId);
    const latestAccessToken = trimOrNull(latestConfig?.githubModelsAccessToken);

    if (
      latestAccessToken &&
      !shouldRefreshGitHubToken(latestConfig?.githubModelsTokenExpiresAt)
    ) {
      return latestAccessToken;
    }

    if (latestConfig) {
      config = latestConfig;
      storedAccessToken = latestAccessToken;
      manualToken = readManualGitHubToken(config, usage, storedAccessToken);
    }
  }

  const refreshToken = decryptGitHubRefreshToken(
    config.githubModelsRefreshTokenCiphertext
  );

  if (refreshToken) {
    if (isRefreshTokenExpired(config)) {
      const usableStoredToken = readUsableStoredGitHubToken(config);
      if (usableStoredToken) {
        logger.warn("resolveGitHubModelsAccessToken.refreshTokenExpiredUsingStoredAccessToken", {
          workspaceId,
          usage,
          accessTokenExpiresAt: formatDate(config.githubModelsTokenExpiresAt),
          refreshTokenExpiresAt: formatDate(
            config.githubModelsRefreshTokenExpiresAt
          ),
        });
        return usableStoredToken;
      }

      if (manualToken) {
        return manualToken;
      }

      throw new Error(
        "The saved GitHub authorization expired. Reconnect GitHub from Dashboard Settings -> AI."
      );
    }

    try {
      const refreshed = await refreshGitHubModelsUserAccessToken(refreshToken);

      await prisma.aIConfig.update({
        where: { workspaceId },
        data: {
          githubModelsAccessToken: refreshed.accessToken,
          githubModelsRefreshTokenCiphertext: refreshed.refreshToken
            ? refreshToken === refreshed.refreshToken
              ? config.githubModelsRefreshTokenCiphertext || null
              : encryptGitHubRefreshToken(refreshed.refreshToken)
            : config.githubModelsRefreshTokenCiphertext || null,
          githubModelsTokenExpiresAt: refreshed.accessTokenExpiresAt,
          githubModelsRefreshTokenExpiresAt:
            refreshed.refreshTokenExpiresAt,
          ...(config.provider === "GITHUB" ? { apiKey: refreshed.accessToken } : {}),
        },
      });

      logger.info("resolveGitHubModelsAccessToken.refreshed", {
        workspaceId,
        usage,
        accessTokenExpiresAt: formatDate(refreshed.accessTokenExpiresAt),
        refreshTokenExpiresAt: formatDate(refreshed.refreshTokenExpiresAt),
        rotatedRefreshToken: Boolean(
          refreshed.refreshToken && refreshed.refreshToken !== refreshToken
        ),
      });

      return refreshed.accessToken;
    } catch (error) {
      const latestConfig = await loadLatestGitHubRuntimeTokenState(workspaceId);
      const latestAccessToken = trimOrNull(latestConfig?.githubModelsAccessToken);
      if (
        latestAccessToken &&
        !shouldRefreshGitHubToken(latestConfig?.githubModelsTokenExpiresAt)
      ) {
        logger.warn("resolveGitHubModelsAccessToken.refreshFailedUsingLatestToken", {
          workspaceId,
          usage,
          accessTokenExpiresAt: formatDate(latestConfig?.githubModelsTokenExpiresAt),
          error: errorMessage(error),
        });
        return latestAccessToken;
      }

      const usableStoredToken = readUsableStoredGitHubToken(config);
      if (usableStoredToken) {
        logger.warn("resolveGitHubModelsAccessToken.refreshFailedUsingStoredAccessToken", {
          workspaceId,
          usage,
          accessTokenExpiresAt: formatDate(config.githubModelsTokenExpiresAt),
          error: errorMessage(error),
        });
        return usableStoredToken;
      }

      const fallbackManualToken = readManualGitHubToken(
        latestConfig || config,
        usage,
        latestAccessToken || storedAccessToken
      );
      if (fallbackManualToken) {
        logger.warn("resolveGitHubModelsAccessToken.refreshFailedUsingManualToken", {
          workspaceId,
          usage,
          error: errorMessage(error),
        });
        return fallbackManualToken;
      }

      throw new Error(
        `GitHub Copilot connection could not be renewed. Reconnect GitHub from Dashboard Settings -> AI. (${errorMessage(error)})`
      );
    }
  }

  if (storedAccessToken && !config.githubModelsTokenExpiresAt) {
    return storedAccessToken;
  }

  if (manualToken) {
    return manualToken;
  }

  if (isNonProduction()) {
    return "mock_github";
  }

  throw new Error(
    "GitHub Copilot credentials are required. Connect GitHub Copilot from Dashboard Settings -> AI or save a Copilot-enabled GitHub token manually."
  );
}
