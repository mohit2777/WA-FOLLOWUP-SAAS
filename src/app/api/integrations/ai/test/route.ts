import { NextRequest, NextResponse } from "next/server";

import { normalizeChatModelForProvider } from "@/lib/ai/model-defaults";
import { resolveChatConfig } from "@/lib/ai/runtime-config";
import { runWhatsAppAgentProductionDryRun } from "@/lib/ai/runtime-validation";
import type { LLMProvider } from "@/lib/ai/llm";
import { prisma } from "@/lib/db";
import { createLogger } from "@/lib/logging";
import { getWorkspaceMembershipWithRole } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";

type RuntimeAIConfig = {
  provider?: LLMProvider | null;
  apiKey?: string | null;
  model?: string | null;
  githubModelsAccessToken?: string | null;
  githubModelsRefreshTokenCiphertext?: string | null;
  githubModelsUserLogin?: string | null;
  githubModelsTokenExpiresAt?: Date | null;
  githubModelsRefreshTokenExpiresAt?: Date | null;
} | null;

const logger = createLogger({ component: "aiIntegrationTest" });

function trim(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function normalizeChatProvider(value: unknown): LLMProvider {
  return value === "ANTHROPIC" ||
    value === "GEMINI" ||
    value === "GITHUB" ||
    value === "GITHUB_MODELS" ||
    value === "GROQ" ||
    value === "NVIDIA" ||
    value === "OPENROUTER"
    ? value
    : "OPENAI";
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));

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
      githubModelsAccessToken: true,
      githubModelsRefreshTokenCiphertext: true,
      githubModelsUserLogin: true,
      githubModelsTokenExpiresAt: true,
      githubModelsRefreshTokenExpiresAt: true,
    },
  });

  const provider = normalizeChatProvider(body.provider ?? config?.provider);
  const model = normalizeChatModelForProvider(
    provider,
    trim(body.model) || (config?.provider === provider ? config.model : null)
  );

  try {
    const runtimeConfig = await resolveChatConfig(
      membership.workspaceId,
      buildRuntimeConfig(config, provider, model, body)
    );
    const result = await runWhatsAppAgentProductionDryRun({
      workspaceId: membership.workspaceId,
      ...runtimeConfig,
    });

    logger.info("aiIntegrationTest.completed", {
      workspaceId: membership.workspaceId,
      provider: result.provider,
      model: result.model,
      passed: result.passed,
      durationMs: result.durationMs,
      executedToolNames: result.executedToolNames,
    });

    return NextResponse.json(result);
  } catch (testError) {
    const message =
      testError instanceof Error
        ? testError.message
        : "Failed to test the configured LLM.";

    logger.warn("aiIntegrationTest.failed", {
      workspaceId: membership.workspaceId,
      provider,
      model,
      errorMessage: message,
    });

    return NextResponse.json({
      provider,
      model,
      mode: "live",
      passed: false,
      durationMs: 0,
      directChatPreview: "",
      finalReplyPreview: "",
      executedToolNames: [],
      checks: [],
      error: message,
    });
  }
}

function buildRuntimeConfig(
  config: RuntimeAIConfig,
  provider: LLMProvider,
  model: string,
  body: Record<string, unknown>
): RuntimeAIConfig {
  const draftApiKey = trim(body.apiKey);
  const canReuseStoredApiKey = config?.provider === provider;

  return {
    ...config,
    provider,
    model,
    apiKey: draftApiKey || (canReuseStoredApiKey ? config?.apiKey || null : null),
  };
}
