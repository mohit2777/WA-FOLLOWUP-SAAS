import { isNonProduction } from "@/lib/mock-mode";
import { createLogger } from "@/lib/logging";
import { loadAIConfigForRuntime } from "@/lib/ai/runtime-config";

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
  OPENROUTER: "openai/text-embedding-3-small",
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

export function normalizeEmbeddingProvider(value: unknown): EmbeddingProvider {
  return value === "OPENROUTER" ? "OPENROUTER" : "OPENAI";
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

  return true;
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

function normalizeEmbeddingModelForProvider(
  provider: EmbeddingProvider,
  model: unknown
) {
  const trimmed = trimOrNull(model);
  if (!trimmed) {
    return getDefaultEmbeddingModel(provider);
  }

  if (provider === "OPENAI") {
    return trimmed === "text-embedding-3-large"
      ? "text-embedding-3-large"
      : "text-embedding-3-small";
  }

  if (trimmed === "text-embedding-3-large") {
    return "openai/text-embedding-3-large";
  }

  if (trimmed === "text-embedding-3-small") {
    return "openai/text-embedding-3-small";
  }

  return "openai/text-embedding-3-small";
}

export function getEffectiveEmbeddingTarget(
  config?: {
    embeddingProvider?: string | null;
    embeddingModel?: string | null;
  } | null
) {
  const provider = normalizeEmbeddingProvider(config?.embeddingProvider);
  const model = normalizeEmbeddingModelForProvider(
    provider,
    config?.embeddingModel
  );

  return { provider, model };
}

export async function resolveEmbeddingConfig(
  workspaceId: string,
  aiConfig?: AIConfigShape
): Promise<ResolvedEmbeddingConfig> {
  const config = await loadAIConfigWithEmbeddings(workspaceId, aiConfig);
  const originalProvider = config?.embeddingProvider;
  const provider = normalizeEmbeddingProvider(config?.embeddingProvider);
  const model = normalizeEmbeddingModelForProvider(
    provider,
    config?.embeddingModel
  );
  const chatProvider = normalizeChatProvider(config?.provider);
  const hasSupportedStoredProvider =
    originalProvider === "OPENAI" || originalProvider === "OPENROUTER";
  const workspaceEmbeddingKey = hasSupportedStoredProvider
    ? trimOrNull(config?.embeddingApiKey)
    : null;
  const legacySharedProviderKey =
    provider === chatProvider &&
    (provider === "OPENAI" || provider === "OPENROUTER")
      ? trimOrNull(config?.apiKey)
      : null;
  const envKey =
    provider === "OPENAI"
      ? trimOrNull(process.env.OPENAI_API_KEY)
      : provider === "OPENROUTER"
        ? trimOrNull(process.env.OPENROUTER_API_KEY)
        : null;
  const apiKey =
    workspaceEmbeddingKey ||
    legacySharedProviderKey ||
    envKey ||
    (isNonProduction() ? `mock_${provider.toLowerCase()}` : null);

  if (!apiKey) {
    const providerLabel =
      provider === "OPENROUTER"
        ? "OpenRouter"
        : "OpenAI";
    const envLabel =
      provider === "OPENROUTER"
        ? "OPENROUTER_API_KEY"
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
    keySource: workspaceEmbeddingKey
      ? "workspace_embedding_key"
      : legacySharedProviderKey
        ? "legacy_shared_chat_key"
        : envKey
          ? "environment"
          : isNonProduction()
            ? "mock"
            : "missing",
    hasWorkspaceEmbeddingKey: Boolean(workspaceEmbeddingKey),
    hasLegacySharedKey: Boolean(legacySharedProviderKey),
    hasEnvKey: Boolean(envKey),
    hadUnsupportedStoredProvider: Boolean(
      originalProvider &&
        originalProvider !== "OPENAI" &&
        originalProvider !== "OPENROUTER"
    ),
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
