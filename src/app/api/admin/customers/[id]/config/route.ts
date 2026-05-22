import { NextRequest, NextResponse } from "next/server";

import { requireSuperAdmin } from "@/lib/admin";
import {
  getDefaultEmbeddingModel,
  getEffectiveEmbeddingTarget,
  normalizeEmbeddingProvider,
  resolveEmbeddingConfig,
} from "@/lib/ai/embeddings";
import { normalizeAICallingProvider } from "@/lib/ai-calling";
import { normalizeChatModelForProvider } from "@/lib/ai/model-defaults";
import { resolveChatConfig } from "@/lib/ai/runtime-config";
import { reindexWorkspaceKnowledgeBase } from "@/lib/ai/reindex";
import { prisma } from "@/lib/db";

function isMaskedSecret(value: string | null | undefined) {
  return Boolean(value && value.startsWith("****"));
}

function mask(value: string | null | undefined) {
  if (!value) return null;
  if (value.length <= 4) return "****";
  return `****${value.slice(-4)}`;
}

function trimOrNull(value: unknown) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function normalizeChatProvider(value: unknown) {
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

// PUT /api/admin/customers/[id]/config — save WhatsApp/Vapi/AI config for a workspace
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { error } = await requireSuperAdmin();
  if (error) return error;

  const workspaceId = id;
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { id: true, name: true },
  });
  if (!workspace) {
    return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  }

  const body = await req.json();
  const { section } = body;
  let responsePayload: Record<string, unknown> = {
    status: "updated",
    section,
  };

  switch (section) {
    case "whatsapp": {
      const existing = await prisma.whatsAppConfig.findUnique({
        where: { workspaceId },
      });

      await prisma.whatsAppConfig.upsert({
        where: { workspaceId },
        create: {
          workspaceId,
          phoneNumberId: body.phoneNumberId,
          businessAccountId: body.businessAccountId,
          accessToken: body.accessToken,
          verifyToken: body.verifyToken,
          webhookSecret: trimOrNull(body.webhookSecret),
          isActive: body.isActive ?? true,
          displayPhoneNumber: trimOrNull(body.displayPhoneNumber),
        },
        update: {
          phoneNumberId: body.phoneNumberId,
          businessAccountId: body.businessAccountId,
          accessToken:
            !isMaskedSecret(body.accessToken) && trimOrNull(body.accessToken)
              ? body.accessToken
              : existing?.accessToken || "",
          verifyToken:
            !isMaskedSecret(body.verifyToken) && trimOrNull(body.verifyToken)
              ? body.verifyToken
              : existing?.verifyToken || "",
          webhookSecret:
            !isMaskedSecret(body.webhookSecret)
              ? trimOrNull(body.webhookSecret)
              : existing?.webhookSecret || null,
          isActive: body.isActive,
          displayPhoneNumber: trimOrNull(body.displayPhoneNumber),
        },
      });
      break;
    }

    case "calling":
    case "vapi": {
      const existing = await prisma.vapiConfig.findUnique({
        where: { workspaceId },
      });

      const apiKey =
        !isMaskedSecret(body.apiKey) && trimOrNull(body.apiKey)
          ? body.apiKey.trim()
          : existing?.apiKey || null;
      const bolnaApiKey =
        !isMaskedSecret(body.bolnaApiKey) && trimOrNull(body.bolnaApiKey)
          ? body.bolnaApiKey.trim()
          : existing?.bolnaApiKey || null;
      const callingProvider =
        body.callingProvider === undefined
          ? normalizeAICallingProvider(existing?.callingProvider)
          : normalizeAICallingProvider(body.callingProvider);
      const isActive = body.isActive ?? existing?.isActive ?? true;
      const phoneNumberId =
        trimOrNull(body.phoneNumberId) || existing?.phoneNumberId || null;
      const assistantId =
        trimOrNull(body.assistantId) || existing?.assistantId || null;
      const bolnaAgentId =
        trimOrNull(body.bolnaAgentId) || existing?.bolnaAgentId || null;
      const bolnaFromPhoneNumber =
        trimOrNull(body.bolnaFromPhoneNumber) ||
        existing?.bolnaFromPhoneNumber ||
        null;

      if (callingProvider === "VAPI" && isActive && !apiKey) {
        return NextResponse.json(
          { error: "Vapi API key is required before enabling Vapi calls." },
          { status: 400 }
        );
      }

      if (callingProvider === "VAPI" && isActive && !phoneNumberId) {
        return NextResponse.json(
          { error: "Vapi Phone Number ID is required before enabling Vapi calls." },
          { status: 400 }
        );
      }

      if (callingProvider === "VAPI" && isActive && !assistantId) {
        return NextResponse.json(
          {
            error:
              "Vapi Assistant ID is required because assistants are managed in Vapi.",
          },
          { status: 400 }
        );
      }

      if (callingProvider === "BOLNA" && isActive && !bolnaApiKey) {
        return NextResponse.json(
          { error: "Bolna API key is required before enabling Bolna calls." },
          { status: 400 }
        );
      }

      if (callingProvider === "BOLNA" && isActive && !bolnaAgentId) {
        return NextResponse.json(
          { error: "Bolna Agent ID is required before enabling Bolna calls." },
          { status: 400 }
        );
      }

      if (callingProvider === "BOLNA" && isActive && !bolnaFromPhoneNumber) {
        return NextResponse.json(
          {
            error:
              "Bolna outbound phone number is required before enabling Bolna calls.",
          },
          { status: 400 }
        );
      }

      const savedConfig = await prisma.vapiConfig.upsert({
        where: { workspaceId },
        create: {
          workspaceId,
          callingProvider,
          apiKey,
          publicKey: trimOrNull(body.publicKey),
          phoneNumberId,
          assistantName: trimOrNull(body.assistantName),
          assistantId,
          bolnaApiKey,
          bolnaAgentId,
          bolnaFromPhoneNumber,
          bolnaVoiceId: trimOrNull(body.bolnaVoiceId),
          modelProvider: trimOrNull(body.modelProvider) || "openai",
          modelName: trimOrNull(body.modelName) || "gpt-4o",
          voiceProvider: trimOrNull(body.voiceProvider) || "vapi",
          voiceId: trimOrNull(body.voiceId) || "Elliot",
          transcriberProvider: trimOrNull(body.transcriberProvider) || "deepgram",
          transcriberModel: trimOrNull(body.transcriberModel) || "nova-3",
          language: trimOrNull(body.language) || "en",
          firstMessage: trimOrNull(body.firstMessage),
          voicemailMessage: trimOrNull(body.voicemailMessage),
          endCallMessage: trimOrNull(body.endCallMessage),
          systemPrompt: trimOrNull(body.systemPrompt),
          customKeywords: Array.isArray(body.customKeywords) ? body.customKeywords : [],
          customKeyterms: Array.isArray(body.customKeyterms) ? body.customKeyterms : [],
          assistantSyncError: null,
          assistantLastSyncedAt: null,
          isActive,
        },
        update: {
          callingProvider,
          apiKey,
          publicKey: trimOrNull(body.publicKey) || existing?.publicKey || null,
          phoneNumberId,
          assistantName:
            trimOrNull(body.assistantName) || existing?.assistantName || null,
          assistantId,
          bolnaApiKey,
          bolnaAgentId,
          bolnaFromPhoneNumber,
          bolnaVoiceId:
            trimOrNull(body.bolnaVoiceId) || existing?.bolnaVoiceId || null,
          modelProvider:
            trimOrNull(body.modelProvider) || existing?.modelProvider || "openai",
          modelName: trimOrNull(body.modelName) || existing?.modelName || "gpt-4o",
          voiceProvider:
            trimOrNull(body.voiceProvider) || existing?.voiceProvider || "vapi",
          voiceId: trimOrNull(body.voiceId) || existing?.voiceId || "Elliot",
          transcriberProvider:
            trimOrNull(body.transcriberProvider) ||
            existing?.transcriberProvider ||
            "deepgram",
          transcriberModel:
            trimOrNull(body.transcriberModel) ||
            existing?.transcriberModel ||
            "nova-3",
          language: trimOrNull(body.language) || existing?.language || "en",
          firstMessage:
            trimOrNull(body.firstMessage) || existing?.firstMessage || null,
          voicemailMessage:
            trimOrNull(body.voicemailMessage) ||
            existing?.voicemailMessage ||
            null,
          endCallMessage:
            trimOrNull(body.endCallMessage) || existing?.endCallMessage || null,
          systemPrompt:
            trimOrNull(body.systemPrompt) || existing?.systemPrompt || null,
          customKeywords: Array.isArray(body.customKeywords)
            ? body.customKeywords
            : existing?.customKeywords || [],
          customKeyterms: Array.isArray(body.customKeyterms)
            ? body.customKeyterms
            : existing?.customKeyterms || [],
          assistantSyncError: null,
          assistantLastSyncedAt: null,
          isActive,
        },
      });

      responsePayload = {
        ...responsePayload,
        provider: callingProvider,
        synced: false,
        manualMode: true,
        assistantId:
          callingProvider === "BOLNA"
            ? savedConfig.bolnaAgentId
            : savedConfig.assistantId,
      };
      break;
    }

    case "ai": {
      const existing = await prisma.aIConfig.findUnique({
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
      const nextProvider = normalizeChatProvider(body.provider);
      const providerChanged = Boolean(
        existing?.provider && existing.provider !== nextProvider
      );
      const nextModel = normalizeChatModelForProvider(
        nextProvider,
        trimOrNull(body.model) || (!providerChanged ? existing?.model : null)
      );
      const githubRuntimeConfig =
        nextProvider === "GITHUB"
          ? {
              ...existing,
              provider: "GITHUB",
              apiKey: existing?.provider === "GITHUB" ? existing.apiKey : null,
              model: nextModel,
            }
          : existing;
      const connectedGitHubApiKey =
        nextProvider === "GITHUB" &&
        !isMaskedSecret(body.apiKey) &&
        !trimOrNull(body.apiKey)
          ? await resolveChatConfig(workspaceId, githubRuntimeConfig).then(
              (config) => config.apiKey
            ).catch(() => null)
          : null;
      const apiKey =
        !isMaskedSecret(body.apiKey) && trimOrNull(body.apiKey)
          ? body.apiKey.trim()
          : connectedGitHubApiKey ||
            (!providerChanged ? existing?.apiKey || null : null);

      if (!apiKey) {
        return NextResponse.json(
          { error: "LLM API key is required for the initial save." },
          { status: 400 }
        );
      }

      const nextEmbeddingProvider = normalizeEmbeddingProvider(
        body.embeddingProvider
      );
      const embeddingProviderChanged = Boolean(
        existing?.embeddingProvider &&
          existing.embeddingProvider !== nextEmbeddingProvider
      );
      const nextEmbeddingModel = getEffectiveEmbeddingTarget({
        embeddingProvider: nextEmbeddingProvider,
        embeddingModel:
          trimOrNull(body.embeddingModel) ||
          (!embeddingProviderChanged ? existing?.embeddingModel : null) ||
          getDefaultEmbeddingModel(nextEmbeddingProvider),
      }).model;
      const nextEmbeddingApiKey =
        !isMaskedSecret(body.embeddingApiKey) && trimOrNull(body.embeddingApiKey)
          ? body.embeddingApiKey.trim()
          : !embeddingProviderChanged
            ? existing?.embeddingApiKey || null
            : null;

      try {
        await resolveEmbeddingConfig(workspaceId, {
          provider: nextProvider,
          apiKey,
          embeddingProvider: nextEmbeddingProvider,
          embeddingApiKey: nextEmbeddingApiKey,
          embeddingModel: nextEmbeddingModel,
          githubModelsAccessToken: existing?.githubModelsAccessToken,
          githubModelsRefreshTokenCiphertext:
            existing?.githubModelsRefreshTokenCiphertext,
          githubModelsUserLogin: existing?.githubModelsUserLogin,
          githubModelsTokenExpiresAt: existing?.githubModelsTokenExpiresAt,
          githubModelsRefreshTokenExpiresAt:
            existing?.githubModelsRefreshTokenExpiresAt,
        });
      } catch (error) {
        return NextResponse.json(
          {
            error:
              error instanceof Error
                ? error.message
                : "Embedding configuration is invalid.",
          },
          { status: 400 }
        );
      }

      const previousEmbeddingTarget = getEffectiveEmbeddingTarget(existing);

      await prisma.aIConfig.upsert({
        where: { workspaceId },
        create: {
          workspaceId,
          provider: nextProvider,
          apiKey,
          model: nextModel,
          embeddingProvider: nextEmbeddingProvider,
          embeddingApiKey: nextEmbeddingApiKey,
          embeddingModel: nextEmbeddingModel,
          chatSystemPrompt: trimOrNull(body.chatSystemPrompt),
          followUpPrompt: trimOrNull(body.followUpPrompt),
        },
        update: {
          provider: nextProvider,
          apiKey,
          model: nextModel,
          embeddingProvider: nextEmbeddingProvider,
          embeddingApiKey: nextEmbeddingApiKey,
          embeddingModel: nextEmbeddingModel,
          chatSystemPrompt: trimOrNull(body.chatSystemPrompt),
          followUpPrompt: trimOrNull(body.followUpPrompt),
        },
      });

      if (
        previousEmbeddingTarget.provider !== nextEmbeddingProvider ||
        previousEmbeddingTarget.model !== nextEmbeddingModel
      ) {
        const reindexResult = await reindexWorkspaceKnowledgeBase(workspaceId);

        if (reindexResult.failed > 0) {
          responsePayload = {
            ...responsePayload,
            warning: `Embedding target changed and ${reindexResult.succeeded}/${reindexResult.total} knowledge documents were reindexed. ${reindexResult.failed} document(s) need attention.`,
          };
        } else if (reindexResult.total > 0) {
          responsePayload = {
            ...responsePayload,
            message: `Embedding target changed and ${reindexResult.total} knowledge document(s) were reindexed.`,
          };
        }
      }
      break;
    }
    default:
      return NextResponse.json({ error: "Invalid section" }, { status: 400 });
  }

  return NextResponse.json(responsePayload);
}

// GET /api/admin/customers/[id]/config — get config for admin (secrets redacted)
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { error } = await requireSuperAdmin();
  if (error) return error;

  const workspace = await prisma.workspace.findUnique({
    where: { id },
    include: {
      whatsappConfig: true,
      vapiConfig: true,
      aiConfig: {
        select: {
          id: true,
          provider: true,
          apiKey: true,
          model: true,
          embeddingProvider: true,
          embeddingApiKey: true,
          embeddingModel: true,
          githubModelsAccessToken: true,
          githubModelsUserLogin: true,
          githubModelsTokenExpiresAt: true,
          githubModelsRefreshTokenCiphertext: true,
          chatSystemPrompt: true,
          followUpPrompt: true,
        },
      },
    },
  });

  if (!workspace) {
    return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  }

  const whatsapp = workspace.whatsappConfig
    ? {
        id: workspace.whatsappConfig.id,
        phoneNumberId: workspace.whatsappConfig.phoneNumberId,
        businessAccountId: workspace.whatsappConfig.businessAccountId,
        displayPhoneNumber: workspace.whatsappConfig.displayPhoneNumber,
        accessToken: mask(workspace.whatsappConfig.accessToken),
        verifyToken: mask(workspace.whatsappConfig.verifyToken),
        webhookSecret: mask(workspace.whatsappConfig.webhookSecret),
        isActive: workspace.whatsappConfig.isActive,
      }
    : null;

  const vapi = workspace.vapiConfig
    ? {
        id: workspace.vapiConfig.id,
        callingProvider: workspace.vapiConfig.callingProvider,
        apiKey: mask(workspace.vapiConfig.apiKey),
        hasApiKey: Boolean(workspace.vapiConfig.apiKey),
        publicKey: workspace.vapiConfig.publicKey,
        phoneNumberId: workspace.vapiConfig.phoneNumberId,
        assistantName: workspace.vapiConfig.assistantName,
        assistantId: workspace.vapiConfig.assistantId,
        bolnaApiKey: mask(workspace.vapiConfig.bolnaApiKey),
        hasBolnaApiKey: Boolean(workspace.vapiConfig.bolnaApiKey),
        bolnaAgentId: workspace.vapiConfig.bolnaAgentId,
        bolnaFromPhoneNumber: workspace.vapiConfig.bolnaFromPhoneNumber,
        bolnaVoiceId: workspace.vapiConfig.bolnaVoiceId,
        modelProvider: workspace.vapiConfig.modelProvider,
        modelName: workspace.vapiConfig.modelName,
        voiceProvider: workspace.vapiConfig.voiceProvider,
        voiceId: workspace.vapiConfig.voiceId,
        transcriberProvider: workspace.vapiConfig.transcriberProvider,
        transcriberModel: workspace.vapiConfig.transcriberModel,
        language: workspace.vapiConfig.language,
        firstMessage: workspace.vapiConfig.firstMessage,
        voicemailMessage: workspace.vapiConfig.voicemailMessage,
        endCallMessage: workspace.vapiConfig.endCallMessage,
        systemPrompt: workspace.vapiConfig.systemPrompt,
        customKeywords: workspace.vapiConfig.customKeywords,
        customKeyterms: workspace.vapiConfig.customKeyterms,
        assistantLastSyncedAt: workspace.vapiConfig.assistantLastSyncedAt,
        assistantSyncError: workspace.vapiConfig.assistantSyncError,
        isActive: workspace.vapiConfig.isActive,
      }
    : null;

  const effectiveEmbeddingTarget = getEffectiveEmbeddingTarget(workspace.aiConfig);
  const ai = workspace.aiConfig
    ? {
        id: workspace.aiConfig.id,
        provider: workspace.aiConfig.provider,
        model: workspace.aiConfig.model,
        apiKey: mask(workspace.aiConfig.apiKey),
        embeddingProvider: effectiveEmbeddingTarget.provider,
        embeddingModel: effectiveEmbeddingTarget.model,
        embeddingApiKey: mask(workspace.aiConfig.embeddingApiKey),
        githubModelsUserLogin: workspace.aiConfig.githubModelsUserLogin,
        githubModelsTokenExpiresAt: workspace.aiConfig.githubModelsTokenExpiresAt,
        hasGitHubConnection: Boolean(
          workspace.aiConfig.githubModelsAccessToken ||
            workspace.aiConfig.githubModelsRefreshTokenCiphertext
        ),
        chatSystemPrompt: workspace.aiConfig.chatSystemPrompt,
        followUpPrompt: workspace.aiConfig.followUpPrompt,
      }
    : null;

  return NextResponse.json({ whatsapp, vapi, calling: vapi, ai });
}
