import { prisma } from "@/lib/db";
import { isNonProduction } from "@/lib/mock-mode";
import { createLogger } from "@/lib/logging";
import { normalizeChatModelForProvider } from "@/lib/ai/model-defaults";
import {
  decryptGitHubRefreshToken,
  encryptGitHubRefreshToken,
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
  const config = aiConfig || {};
  const storedAccessToken = trimOrNull(config.githubModelsAccessToken);
  const manualToken =
    usage === "embedding"
      ? trimOrNull(config.embeddingApiKey) ||
        (config.provider === "GITHUB" ? trimOrNull(config.apiKey) : null)
      : trimOrNull(config.apiKey);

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

  const refreshToken = decryptGitHubRefreshToken(
    config.githubModelsRefreshTokenCiphertext
  );

  if (refreshToken) {
    if (
      config.githubModelsRefreshTokenExpiresAt &&
      config.githubModelsRefreshTokenExpiresAt.getTime() <= Date.now()
    ) {
      if (manualToken) {
        return manualToken;
      }

      throw new Error(
        "The saved GitHub authorization expired. Reconnect GitHub from Dashboard Settings -> AI."
      );
    }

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

    return refreshed.accessToken;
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
