import { prisma } from "@/lib/db";
import { isNonProduction } from "@/lib/mock-mode";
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

const DEFAULT_CHAT_MODEL_BY_PROVIDER: Record<LLMProvider, string> = {
  OPENAI: "gpt-4o",
  ANTHROPIC: "claude-sonnet-4-20250514",
  GEMINI: "gemini-pro",
  GITHUB: "openai/gpt-5-mini",
  OPENROUTER: "openai/gpt-5-mini",
};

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
    value === "OPENROUTER"
  ) {
    return value;
  }

  return "OPENAI";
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
  const model =
    trimOrNull(config?.model) || DEFAULT_CHAT_MODEL_BY_PROVIDER[provider];

  if (provider === "GITHUB") {
    const apiKey = await resolveGitHubModelsAccessToken(
      workspaceId,
      config,
      "chat"
    );

    return {
      provider,
      apiKey,
      model,
    };
  }

  const apiKey =
    trimOrNull(config?.apiKey) ||
    (isNonProduction() ? `mock_${provider.toLowerCase()}` : null);

  if (!apiKey) {
    throw new Error(
      `${provider} API credentials are required before this workspace can use chat completions.`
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
  const envToken =
    trimOrNull(process.env.GITHUB_MODELS_TOKEN) ||
    trimOrNull(process.env.COPILOT_GITHUB_TOKEN);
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
      if (manualToken || envToken) {
        return manualToken || envToken || "";
      }

      throw new Error(
        "The GitHub Models authorization expired. Reconnect GitHub from Dashboard Settings -> AI."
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
        ...(config.embeddingProvider === "GITHUB"
          ? { embeddingApiKey: refreshed.accessToken }
          : {}),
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

  if (envToken) {
    return envToken;
  }

  if (isNonProduction()) {
    return "mock_github";
  }

  throw new Error(
    "GitHub Models credentials are required. Connect GitHub from Dashboard Settings -> AI or save a GitHub Models token manually."
  );
}
