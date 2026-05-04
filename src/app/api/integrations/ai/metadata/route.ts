import { NextRequest, NextResponse } from "next/server";

import { resolveEmbeddingConfig } from "@/lib/ai/embeddings";
import { resolveChatConfig } from "@/lib/ai/runtime-config";
import { prisma } from "@/lib/db";
import {
  listAnthropicModels,
  listGeminiModels,
  listGitHubModels,
  listGroqModels,
  listOpenAiModels,
  listOpenRouterModels,
  type AIModelSummary,
} from "@/lib/integration-metadata";
import { getWorkspaceMembershipWithRole } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";

type ChatProvider =
  | "OPENAI"
  | "ANTHROPIC"
  | "GEMINI"
  | "GITHUB"
  | "GITHUB_MODELS"
  | "GROQ"
  | "OPENROUTER";
type EmbeddingProvider = "OPENAI" | "OPENROUTER";
type RuntimeAIConfig = {
  provider?: ChatProvider | null;
  apiKey?: string | null;
  model?: string | null;
  embeddingProvider?: EmbeddingProvider | null;
  embeddingApiKey?: string | null;
  embeddingModel?: string | null;
  githubModelsAccessToken?: string | null;
  githubModelsRefreshTokenCiphertext?: string | null;
  githubModelsUserLogin?: string | null;
  githubModelsTokenExpiresAt?: Date | null;
  githubModelsRefreshTokenExpiresAt?: Date | null;
} | null;

type MetadataResponse = {
  kind: "chat" | "embedding";
  provider: string;
  models: AIModelSummary[];
};

function trim(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function normalizeChatProvider(value: unknown): ChatProvider {
  return value === "ANTHROPIC" ||
    value === "GEMINI" ||
    value === "GITHUB" ||
    value === "GITHUB_MODELS" ||
    value === "GROQ" ||
    value === "OPENROUTER"
    ? value
    : "OPENAI";
}

function normalizeEmbeddingProvider(value: unknown): EmbeddingProvider {
  return value === "OPENROUTER" ? "OPENROUTER" : "OPENAI";
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  return handleRequest(body);
}

async function handleRequest(body: Record<string, unknown>) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { membership, error } = await getWorkspaceMembershipWithRole(
    user.id!,
    "ADMIN"
  );
  if (!membership) {
    return NextResponse.json(
      {
        error:
          error === "Forbidden" ? "Insufficient permissions" : "No workspace",
      },
      { status: error === "Forbidden" ? 403 : 404 }
    );
  }

  const config = await prisma.aIConfig.findUnique({
    where: { workspaceId: membership.workspaceId },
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

  const kind = body.kind === "embedding" ? "embedding" : "chat";

  try {
    if (kind === "chat") {
      const provider = normalizeChatProvider(body.provider ?? config?.provider);
      const apiKey = await resolveLiveChatApiKey(
        membership.workspaceId,
        config,
        provider,
        body
      );
      const models = await resolveLiveChatModels(provider, apiKey);

      return NextResponse.json({
        kind,
        provider,
        models,
      } satisfies MetadataResponse);
    }

    const provider = normalizeEmbeddingProvider(
      body.embeddingProvider ?? config?.embeddingProvider
    );
    const apiKey = await resolveLiveEmbeddingApiKey(
      membership.workspaceId,
      config,
      provider,
      body
    );
    const models = await resolveLiveEmbeddingModels(provider, apiKey);

    return NextResponse.json({
      kind,
      provider,
      models,
    } satisfies MetadataResponse);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to load live provider models.",
      },
      { status: 400 }
    );
  }
}

async function resolveLiveChatApiKey(
  workspaceId: string,
  config: RuntimeAIConfig,
  provider: ChatProvider,
  body: Record<string, unknown>
) {
  const draftApiKey = trim(body.apiKey);
  if (draftApiKey) {
    return draftApiKey;
  }

  if (provider === "GITHUB") {
    const resolved = await resolveChatConfig(workspaceId, {
      ...config,
      provider: "GITHUB",
      apiKey: config?.provider === "GITHUB" ? config?.apiKey : null,
      model: trim(body.model) || config?.model || "gpt-5-mini",
    });
    return resolved.apiKey;
  }

  if (provider === "GITHUB_MODELS") {
    if (config?.provider === provider && trim(config.apiKey)) {
      return trim(config.apiKey)!;
    }

    throw new Error(
      "GitHub Models API key is required before live chat models can be loaded."
    );
  }

  if (provider === "GROQ") {
    if (config?.provider === provider && trim(config.apiKey)) {
      return trim(config.apiKey)!;
    }

    throw new Error(
      "Groq API key is required before live chat models can be loaded."
    );
  }

  if (config?.provider === provider && trim(config.apiKey)) {
    return trim(config.apiKey)!;
  }

  throw new Error(
    `${provider} API key is required before live chat models can be loaded.`
  );
}

async function resolveLiveEmbeddingApiKey(
  workspaceId: string,
  config: RuntimeAIConfig,
  provider: EmbeddingProvider,
  body: Record<string, unknown>
) {
  const draftApiKey = trim(body.embeddingApiKey);
  if (draftApiKey) {
    return draftApiKey;
  }

  const resolved = await resolveEmbeddingConfig(workspaceId, {
    ...config,
    provider: normalizeChatProvider(body.provider ?? config?.provider),
    apiKey: trim(body.apiKey) || config?.apiKey || null,
    embeddingProvider: provider,
    embeddingApiKey:
      config?.embeddingProvider === provider ? config?.embeddingApiKey : null,
    embeddingModel:
      trim(body.embeddingModel) || config?.embeddingModel || null,
  });
  return resolved.apiKey;
}

async function resolveLiveChatModels(provider: ChatProvider, apiKey: string) {
  const models =
    provider === "OPENAI"
      ? await listOpenAiModels(apiKey, "chat")
      : provider === "ANTHROPIC"
        ? await listAnthropicModels(apiKey)
        : provider === "GEMINI"
          ? await listGeminiModels(apiKey, "generateContent")
          : provider === "GITHUB" || provider === "GITHUB_MODELS"
            ? await listGitHubModels(apiKey, "chat", provider)
            : provider === "GROQ"
              ? await listGroqModels(apiKey)
              : await listOpenRouterModels({ apiKey, kind: "chat" });

  if (!models.length) {
    throw new Error(`No live chat models were returned for ${provider}.`);
  }

  return models;
}

async function resolveLiveEmbeddingModels(
  provider: EmbeddingProvider,
  apiKey: string
) {
  const models =
    provider === "OPENAI"
      ? await listOpenAiModels(apiKey, "embedding")
      : await listOpenRouterModels({ apiKey, kind: "embedding" });

  if (!models.length) {
    throw new Error(`No live embedding models were returned for ${provider}.`);
  }

  return models;
}
