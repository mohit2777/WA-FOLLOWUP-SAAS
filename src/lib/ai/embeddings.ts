import { prisma } from "@/lib/db";
import { isNonProduction } from "@/lib/mock-mode";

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
} | null;

const DEFAULT_EMBEDDING_MODEL_BY_PROVIDER: Record<EmbeddingProvider, string> = {
  OPENAI: "text-embedding-ada-002",
  OPENROUTER: "nvidia/llama-nemotron-embed-vl-1b-v2:free",
};

export type ResolvedEmbeddingConfig = EmbeddingRequestConfig;

function trimOrNull(value: unknown) {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function normalizeEmbeddingProvider(value: unknown): EmbeddingProvider {
  return value === "OPENROUTER" ? "OPENROUTER" : "OPENAI";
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

  return (
    Object.prototype.hasOwnProperty.call(config, "embeddingProvider") ||
    Object.prototype.hasOwnProperty.call(config, "embeddingApiKey") ||
    Object.prototype.hasOwnProperty.call(config, "embeddingModel")
  );
}

async function loadAIConfigWithEmbeddings(
  workspaceId: string,
  aiConfig?: AIConfigShape
) {
  if (aiConfig !== undefined && hasExplicitEmbeddingFields(aiConfig)) {
    return aiConfig;
  }

  return prisma.aIConfig.findUnique({
    where: { workspaceId },
    select: {
      provider: true,
      apiKey: true,
      embeddingProvider: true,
      embeddingApiKey: true,
      embeddingModel: true,
    },
  });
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
  const envKey =
    provider === "OPENAI"
      ? trimOrNull(process.env.OPENAI_API_KEY)
      : trimOrNull(process.env.OPENROUTER_API_KEY);
  const apiKey =
    workspaceEmbeddingKey ||
    legacyOpenAIKey ||
    envKey ||
    (isNonProduction() ? `mock_${provider.toLowerCase()}` : null);

  if (!apiKey) {
    const providerLabel = provider === "OPENROUTER" ? "OpenRouter" : "OpenAI";
    const envLabel =
      provider === "OPENROUTER" ? "OPENROUTER_API_KEY" : "OPENAI_API_KEY";

    throw new Error(
      `${providerLabel} embedding credentials are required for document indexing and RAG. Save an embedding API key in Settings or set ${envLabel}.`
    );
  }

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
