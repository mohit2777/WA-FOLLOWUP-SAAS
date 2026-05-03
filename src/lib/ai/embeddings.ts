import { prisma } from "@/lib/db";
import { isNonProduction } from "@/lib/mock-mode";
import { createLogger } from "@/lib/logging";
import { getGitHubRuntimeEnvToken } from "@/lib/ai/github-runtime";
import { loadAIConfigForRuntime, resolveGitHubModelsAccessToken } from "@/lib/ai/runtime-config";

import type {
  EmbeddingProvider,
  EmbeddingRequestConfig,
  LLMProvider,
} from "@/lib/ai/llm";

type AIConfigShape = {
  provider?: string | null;
  apiKey?: string | null;
  embeddingProvider?: string | null;
  embeddingApiKey?: string | null;
  embeddingModel?: string | null;
  githubModelsAccessToken?: string | null;
  githubModelsRefreshTokenCiphertext?: string | null;
  githubModelsUserLogin?: string | null;
  githubModelsTokenExpiresAt?: Date | null;
  githubModelsRefreshTokenExpiresAt?: Date | null;
} | null;

const DEFAULT_EMBEDDING_MODEL_BY_PROVIDER: Record<EmbeddingProvider, string> = {
  OPENAI: "text-embedding-3-small",
  GEMINI: "text-embedding-004",
  OPENROUTER: "openai/text-embedding-3-small",
  GITHUB: "openai/text-embedding-3-small",
};
const logger = createLogger({ component: "embeddingRuntimeConfig" });

export type ResolvedEmbeddingConfig = EmbeddingRequestConfig;

function trimOrNull(value: unknown) {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function normalizeEmbeddingProvider(value: unknown): EmbeddingProvider {
  return value === "OPENROUTER" ||
    value === "GITHUB" ||
    value === "GEMINI"
    ? value
    : "OPENAI";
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

function hasExplicitEmbeddingFields(config: AIConfigShape) {
  if (!config) {
    return false;
  }

  const hasEmbeddingFields =
    Object.prototype.hasOwnProperty.call(config, "embeddingProvider") ||
    Object.prototype.hasOwnProperty.call(config, "embeddingApiKey") ||
    Object.prototype.hasOwnProperty.call(config, "embeddingModel");

  if (!hasEmbeddingFields) {
    return false;
  }

  const provider = normalizeEmbeddingProvider(config.embeddingProvider);
  if (provider !== "GITHUB") {
    return true;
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

async function loadAIConfigWithEmbeddings(
  workspaceId: string,
  aiConfig?: AIConfigShape
) {
  if (aiConfig !== undefined && hasExplicitEmbeddingFields(aiConfig)) {
    return aiConfig;
  }

  return loadAIConfigForRuntime(workspaceId, aiConfig);
}

export function getDefaultEmbeddingModel(provider: EmbeddingProvider) {
  return DEFAULT_EMBEDDING_MODEL_BY_PROVIDER[provider];
}

export function getEffectiveEmbeddingTarget(
  config?: {
    embeddingProvider?: string | null;
    embeddingModel?: string | null;
  } | null
) {
  const provider = normalizeEmbeddingProvider(config?.embeddingProvider);
  const model =
    trimOrNull(config?.embeddingModel) || getDefaultEmbeddingModel(provider);

  return { provider, model };
}

export async function resolveEmbeddingConfig(
  workspaceId: string,
  aiConfig?: AIConfigShape
): Promise<ResolvedEmbeddingConfig> {
  const config = await loadAIConfigWithEmbeddings(workspaceId, aiConfig);
  const provider = normalizeEmbeddingProvider(config?.embeddingProvider);
  const model =
    trimOrNull(config?.embeddingModel) || getDefaultEmbeddingModel(provider);
  const chatProvider = normalizeChatProvider(config?.provider);
  const workspaceEmbeddingKey = trimOrNull(config?.embeddingApiKey);
  const legacyOpenAIKey =
    provider === "OPENAI" && chatProvider === "OPENAI"
      ? trimOrNull(config?.apiKey)
      : null;
  const legacyGeminiKey =
    provider === "GEMINI" && chatProvider === "GEMINI"
      ? trimOrNull(config?.apiKey)
      : null;
  const legacyGitHubKey =
    provider === "GITHUB" && chatProvider === "GITHUB"
      ? trimOrNull(config?.apiKey)
      : null;
  const envKey =
    provider === "OPENAI"
      ? trimOrNull(process.env.OPENAI_API_KEY)
      : provider === "GEMINI"
        ? trimOrNull(process.env.GEMINI_API_KEY) ||
          trimOrNull(process.env.GOOGLE_API_KEY)
      : provider === "OPENROUTER"
        ? trimOrNull(process.env.OPENROUTER_API_KEY)
        : getGitHubRuntimeEnvToken();
  const githubConnectedKey =
    provider === "GITHUB"
      ? await resolveGitHubModelsAccessToken(workspaceId, config, "embedding").catch(
          () => null
        )
      : null;
  const apiKey =
    githubConnectedKey ||
    workspaceEmbeddingKey ||
    legacyOpenAIKey ||
    legacyGeminiKey ||
    legacyGitHubKey ||
    envKey ||
    (isNonProduction() ? `mock_${provider.toLowerCase()}` : null);

  if (!apiKey) {
    const providerLabel =
      provider === "OPENROUTER"
        ? "OpenRouter"
        : provider === "GEMINI"
          ? "Gemini"
        : provider === "GITHUB"
          ? "GitHub"
          : "OpenAI";
    const envLabel =
      provider === "OPENROUTER"
        ? "OPENROUTER_API_KEY"
        : provider === "GEMINI"
          ? "GEMINI_API_KEY or GOOGLE_API_KEY"
        : provider === "GITHUB"
          ? "GITHUB_MODELS_TOKEN, COPILOT_GITHUB_TOKEN, GH_TOKEN, or GITHUB_TOKEN"
          : "OPENAI_API_KEY";

    throw new Error(
      `${providerLabel} embedding credentials are required for document indexing and RAG. Save an embedding API key in Settings or set ${envLabel}.`
    );
  }

  logger.info("resolveEmbeddingConfig.resolved", {
    workspaceId,
    provider,
    model,
    chatProvider,
    keySource: githubConnectedKey
      ? "github_models_connection_or_token"
      : workspaceEmbeddingKey
        ? "workspace_embedding_key"
        : legacyOpenAIKey || legacyGeminiKey || legacyGitHubKey
          ? "legacy_shared_chat_key"
          : envKey
            ? "environment"
            : isNonProduction()
              ? "mock"
              : "missing",
    hasWorkspaceEmbeddingKey: Boolean(workspaceEmbeddingKey),
    hasLegacySharedKey: Boolean(
      legacyOpenAIKey || legacyGeminiKey || legacyGitHubKey
    ),
    hasEnvKey: Boolean(envKey),
    hasGitHubConnectedKey: Boolean(githubConnectedKey),
  });

  return {
    provider,
    apiKey,
    model,
  };
}

export async function resolveEmbeddingApiKey(
  workspaceId: string,
  aiConfig?: AIConfigShape
) {
  const config = await resolveEmbeddingConfig(workspaceId, aiConfig);
  return config.apiKey;
}
