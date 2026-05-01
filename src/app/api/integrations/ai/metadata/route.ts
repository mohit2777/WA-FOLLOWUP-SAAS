import { NextRequest, NextResponse } from "next/server";

import { getDefaultEmbeddingModel, resolveEmbeddingConfig } from "@/lib/ai/embeddings";
import { resolveChatConfig } from "@/lib/ai/runtime-config";
import { prisma } from "@/lib/db";
import {
  listAnthropicModels,
  listGeminiModels,
  listGitHubModels,
  listOpenAiModels,
  listOpenRouterModels,
  type AIModelSummary,
} from "@/lib/integration-metadata";
import { getWorkspaceMembershipWithRole } from "@/lib/permissions";
import {
  AI_MODEL_OPTIONS_BY_PROVIDER,
  EMBEDDING_MODEL_OPTIONS_BY_PROVIDER,
} from "@/lib/prompt-config";
import { getCurrentUser } from "@/lib/session";

type ChatProvider =
  | "OPENAI"
  | "ANTHROPIC"
  | "GEMINI"
  | "GITHUB"
  | "OPENROUTER";
type EmbeddingProvider = "OPENAI" | "OPENROUTER" | "GITHUB";

type MetadataResponse = {
  chatModels: AIModelSummary[];
  embeddingModels: AIModelSummary[];
  chatSource: "live" | "fallback";
  embeddingSource: "live" | "fallback";
  warnings: string[];
};

export async function GET() {
  return handleRequest({});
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
      embeddingProvider: true,
      embeddingApiKey: true,
      embeddingModel: true,
      model: true,
      githubModelsAccessToken: true,
      githubModelsRefreshTokenCiphertext: true,
      githubModelsUserLogin: true,
      githubModelsTokenExpiresAt: true,
      githubModelsRefreshTokenExpiresAt: true,
    },
  });

  const provider = normalizeChatProvider(body.provider ?? config?.provider);
  const embeddingProvider = normalizeEmbeddingProvider(
    body.embeddingProvider ?? config?.embeddingProvider
  );
  const providerChanged = config?.provider && config.provider !== provider;
  const embeddingProviderChanged =
    config?.embeddingProvider && config.embeddingProvider !== embeddingProvider;
  let apiKey = trim(body.apiKey) || (providerChanged ? null : trim(config?.apiKey));
  if (provider === "GITHUB" && !trim(body.apiKey)) {
    apiKey =
      (await resolveChatConfig(membership.workspaceId, {
        ...config,
        provider: "GITHUB",
        apiKey: providerChanged ? null : config?.apiKey,
        model: trim(body.model) || config?.model || "openai/gpt-5-mini",
      })
        .then((resolved) => resolved.apiKey)
        .catch(() => apiKey)) || null;
  }

  let embeddingApiKey =
    trim(body.embeddingApiKey) ||
    (embeddingProviderChanged ? null : trim(config?.embeddingApiKey));
  if (embeddingProvider === "GITHUB" && !trim(body.embeddingApiKey)) {
    embeddingApiKey =
      (await resolveEmbeddingConfig(membership.workspaceId, {
        ...config,
        provider,
        apiKey,
        embeddingProvider,
        embeddingApiKey:
          embeddingProviderChanged ? null : config?.embeddingApiKey,
        embeddingModel:
          trim(body.embeddingModel) ||
          config?.embeddingModel ||
          getDefaultEmbeddingModel(embeddingProvider),
      })
        .then((resolved) => resolved.apiKey)
        .catch(() => embeddingApiKey)) || null;
  }

  const warnings: string[] = [];
  const [chatResult, embeddingResult] = await Promise.all([
    resolveChatModels(provider, apiKey, warnings),
    resolveEmbeddingModels(embeddingProvider, embeddingApiKey, warnings),
  ]);

  const payload: MetadataResponse = {
    chatModels: chatResult.models,
    embeddingModels: embeddingResult.models,
    chatSource: chatResult.source,
    embeddingSource: embeddingResult.source,
    warnings,
  };

  return NextResponse.json(payload);
}

async function resolveChatModels(
  provider: ChatProvider,
  apiKey: string | null,
  warnings: string[]
) {
  const fallback = fallbackModels(provider, AI_MODEL_OPTIONS_BY_PROVIDER[provider] || []);
  if (!apiKey) {
    warnings.push(`${provider} API key is not available, so model suggestions are using the built-in fallback list.`);
    return { models: fallback, source: "fallback" as const };
  }

  try {
    switch (provider) {
      case "OPENAI": {
        const models = await listOpenAiModels(apiKey, "chat");
        return { models: models.length ? models : fallback, source: models.length ? ("live" as const) : ("fallback" as const) };
      }
      case "ANTHROPIC": {
        const models = await listAnthropicModels(apiKey);
        return { models: models.length ? models : fallback, source: models.length ? ("live" as const) : ("fallback" as const) };
      }
      case "GEMINI": {
        const models = await listGeminiModels(apiKey, "generateContent");
        return { models: models.length ? models : fallback, source: models.length ? ("live" as const) : ("fallback" as const) };
      }
      case "GITHUB": {
        if (!apiKey) {
          warnings.push("GitHub Models needs a GitHub token with access to the Models API, so model suggestions are using the built-in fallback list.");
          return { models: fallback, source: "fallback" as const };
        }

        const models = await listGitHubModels(apiKey, "chat");
        return { models: models.length ? models : fallback, source: models.length ? ("live" as const) : ("fallback" as const) };
      }
      case "OPENROUTER": {
        const models = await listOpenRouterModels({
          apiKey,
          kind: "chat",
        });
        return { models: models.length ? models : fallback, source: models.length ? ("live" as const) : ("fallback" as const) };
      }
    }
  } catch (error) {
    warnings.push(
      error instanceof Error
        ? `${provider} live models could not be loaded: ${error.message}`
        : `${provider} live models could not be loaded.`
    );
  }

  return { models: fallback, source: "fallback" as const };
}

async function resolveEmbeddingModels(
  provider: EmbeddingProvider,
  apiKey: string | null,
  warnings: string[]
) {
  const fallback = fallbackModels(
    provider,
    EMBEDDING_MODEL_OPTIONS_BY_PROVIDER[provider] || []
  );

  try {
    switch (provider) {
      case "OPENAI": {
        if (!apiKey) {
          warnings.push("OpenAI embedding API key is not available, so embedding suggestions are using the built-in fallback list.");
          return { models: fallback, source: "fallback" as const };
        }

        const models = await listOpenAiModels(apiKey, "embedding");
        return { models: models.length ? models : fallback, source: models.length ? ("live" as const) : ("fallback" as const) };
      }
      case "OPENROUTER": {
        const models = await listOpenRouterModels({
          apiKey,
          kind: "embedding",
        });
        return { models: models.length ? models : fallback, source: models.length ? ("live" as const) : ("fallback" as const) };
      }
      case "GITHUB": {
        if (!apiKey) {
          warnings.push("GitHub Models needs a GitHub token with access to the Models API, so embedding suggestions are using the built-in fallback list.");
          return { models: fallback, source: "fallback" as const };
        }

        const models = await listGitHubModels(apiKey, "embedding");
        return { models: models.length ? models : fallback, source: models.length ? ("live" as const) : ("fallback" as const) };
      }
    }
  } catch (error) {
    warnings.push(
      error instanceof Error
        ? `${provider} embedding models could not be loaded: ${error.message}`
        : `${provider} embedding models could not be loaded.`
    );
  }

  return { models: fallback, source: "fallback" as const };
}

function normalizeChatProvider(value: unknown): ChatProvider {
  return value === "ANTHROPIC" ||
    value === "GEMINI" ||
    value === "GITHUB" ||
    value === "OPENROUTER"
    ? value
    : "OPENAI";
}

function normalizeEmbeddingProvider(value: unknown): EmbeddingProvider {
  return value === "OPENROUTER" || value === "GITHUB" ? value : "OPENAI";
}

function fallbackModels(provider: string, options: Array<{ value: string; label: string }>) {
  return options.map((option) => ({
    id: option.value,
    label: option.label,
    provider,
  }));
}

function trim(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}
