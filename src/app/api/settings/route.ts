import { NextRequest, NextResponse } from "next/server";

import { createAuditLog } from "@/lib/audit";
import {
  getDefaultEmbeddingModel,
  getEffectiveEmbeddingTarget,
  normalizeEmbeddingProvider,
  resolveEmbeddingConfig,
} from "@/lib/ai/embeddings";
import { normalizeChatModelForProvider } from "@/lib/ai/model-defaults";
import { resolveChatConfig } from "@/lib/ai/runtime-config";
import { validateWhatsAppAgentRuntime } from "@/lib/ai/runtime-validation";
import { reindexWorkspaceKnowledgeBase } from "@/lib/ai/reindex";
import { normalizeAICallingProvider } from "@/lib/ai-calling";
import { prisma } from "@/lib/db";
import { createLogger } from "@/lib/logging";
import { getWorkspaceMembershipWithRole } from "@/lib/permissions";
import { ensureWhatsAppTokenRenewalSchema } from "@/lib/production-schema-repair";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";
import { provisionWorkspaceVapiAssistant } from "@/lib/vapi";
import { checkAndRenewWhatsAppAccessToken } from "@/lib/whatsapp-token-renewal";
import {
  getWorkspaceAgentArchitecture,
  getWorkspaceBusinessProfile,
  getWorkspaceDescription,
  getWorkspaceVapiManagementMode,
  mergeWorkspaceMetadataWithBusinessProfile,
  normalizeAgentArchitecture,
  normalizeBusinessProfile,
} from "@/lib/workspace-profile";

function trimOrNull(value: unknown) {
  if (typeof value !== "string") {
    return null;
  }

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

function getAppBaseUrl() {
  return (
    process.env.APP_URL ||
    process.env.NEXTAUTH_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
}

const logger = createLogger({ component: "settingsApi" });

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error || "");
}

function isDatabaseSchemaError(error: unknown) {
  const code =
    error && typeof error === "object" && "code" in error
      ? String((error as { code?: unknown }).code || "")
      : "";
  const message = getErrorMessage(error).toLowerCase();

  return (
    code === "P2021" ||
    code === "P2022" ||
    message.includes("does not exist") ||
    message.includes("invalid input value for enum") ||
    message.includes('type "embeddingprovider"') ||
    message.includes('type "llmprovider"') ||
    message.includes("githubmodelsaccesstoken") ||
    message.includes("githubmodelsrefreshtokenciphertext")
  );
}

function explainAISettingsError(
  error: unknown,
  provider: string,
  model: string | null,
) {
  const message = getErrorMessage(error).trim();

  if (isDatabaseSchemaError(error)) {
    return "The production database schema is not up to date for the AI settings. Apply the latest Prisma/Supabase migrations first, then save the AI config again.";
  }

  if (
    provider === "GITHUB" &&
    message.includes("The server had an error while processing your request")
  ) {
    return [
      "GitHub Copilot accepted the credential but rejected the validation request with a generic server error.",
      "Reconnect with the GitHub Copilot device login in Settings -> AI, or paste a Copilot-enabled GitHub token in the advanced key field.",
      "If one Copilot model is rejected by your plan, switch to another model in the GitHub Copilot model selector.",
    ].join(" ");
  }

  if (
    provider === "GITHUB" &&
    (message.includes("could not be resolved to a Copilot runtime token") ||
      message.includes("Copilot token exchange"))
  ) {
    return "This GitHub credential could not be used as a Copilot login. Use the GitHub Copilot device login with a Copilot-enabled GitHub account, or paste a Copilot-enabled GitHub token manually.";
  }

  return (
    message ||
    `The selected AI provider/model${model ? ` (${model})` : ""} could not complete the WhatsApp chat agent validation flow.`
  );
}

// Save workspace settings (WhatsApp, Vapi, AI, Calendar configs)
export async function GET() {
  try {
    await ensureWhatsAppTokenRenewalSchema();

    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { membership, error } = await getWorkspaceMembershipWithRole(
      user.id!,
      "ADMIN",
    );
    if (!membership) {
      return NextResponse.json(
        {
          error:
            error === "Forbidden" ? "Insufficient permissions" : "No workspace",
        },
        { status: error === "Forbidden" ? 403 : 404 },
      );
    }

    const workspace = await prisma.workspace.findUnique({
      where: { id: membership.workspaceId },
      include: {
        whatsappConfig: {
          select: {
            id: true,
            phoneNumberId: true,
            businessAccountId: true,
            accessToken: true,
            verifyToken: true,
            webhookSecret: true,
            isActive: true,
            embeddedSignupCompleted: true,
            displayPhoneNumber: true,
            metaAppId: true,
            accessTokenExpiresAt: true,
            accessTokenLastCheckedAt: true,
            accessTokenLastRenewedAt: true,
            accessTokenRenewalStatus: true,
            accessTokenRenewalError: true,
          },
        },
        whatsappTokenRenewalLogs: {
          orderBy: { createdAt: "desc" },
          take: 8,
          select: {
            id: true,
            status: true,
            action: true,
            message: true,
            previousExpiresAt: true,
            nextExpiresAt: true,
            createdAt: true,
          },
        },
        vapiConfig: {
          select: {
            id: true,
            callingProvider: true,
            publicKey: true,
            phoneNumberId: true,
            assistantName: true,
            assistantId: true,
            bolnaAgentId: true,
            bolnaFromPhoneNumber: true,
            bolnaVoiceId: true,
            modelProvider: true,
            modelName: true,
            voiceProvider: true,
            voiceId: true,
            transcriberProvider: true,
            transcriberModel: true,
            language: true,
            firstMessage: true,
            voicemailMessage: true,
            endCallMessage: true,
            systemPrompt: true,
            customKeywords: true,
            customKeyterms: true,
            apiKey: true,
            bolnaApiKey: true,
            assistantLastSyncedAt: true,
            assistantSyncError: true,
            isActive: true,
          },
        },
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
        calendarConfigs: {
          select: { id: true, provider: true, isActive: true },
        },
      },
    });

    if (!workspace) {
      return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
    }

    const {
      whatsappConfig,
      whatsappTokenRenewalLogs,
      vapiConfig,
      aiConfig,
      ...workspaceBase
    } = workspace;
    const effectiveEmbeddingTarget = getEffectiveEmbeddingTarget(aiConfig);
    const [resolvedChatConfig, resolvedEmbeddingConfig] = await Promise.all([
      aiConfig
        ? resolveChatConfig(membership.workspaceId, aiConfig).catch(() => null)
        : Promise.resolve(null),
      aiConfig
        ? resolveEmbeddingConfig(membership.workspaceId, aiConfig).catch(
            () => null,
          )
        : Promise.resolve(null),
    ]);

    return NextResponse.json({
      ...workspaceBase,
      description: getWorkspaceDescription(workspace.metadata),
      businessProfile: getWorkspaceBusinessProfile(workspace.metadata),
      architecture: getWorkspaceAgentArchitecture(workspace.metadata),
      vapiManagementMode: getWorkspaceVapiManagementMode(workspace.metadata),
      whatsapp: whatsappConfig
        ? {
            id: whatsappConfig.id,
            phoneNumberId: whatsappConfig.phoneNumberId,
            businessAccountId: whatsappConfig.businessAccountId,
            displayPhoneNumber: whatsappConfig.displayPhoneNumber,
            embeddedSignupCompleted: whatsappConfig.embeddedSignupCompleted,
            isActive: whatsappConfig.isActive,
            metaAppId: whatsappConfig.metaAppId,
            hasAccessToken: Boolean(whatsappConfig.accessToken),
            hasVerifyToken: Boolean(whatsappConfig.verifyToken),
            hasWebhookSecret: Boolean(whatsappConfig.webhookSecret),
            tokenRenewal: {
              status: whatsappConfig.accessTokenRenewalStatus,
              error: whatsappConfig.accessTokenRenewalError,
              expiresAt:
                whatsappConfig.accessTokenExpiresAt?.toISOString() || null,
              lastCheckedAt:
                whatsappConfig.accessTokenLastCheckedAt?.toISOString() || null,
              lastRenewedAt:
                whatsappConfig.accessTokenLastRenewedAt?.toISOString() || null,
              logs: whatsappTokenRenewalLogs.map((log) => ({
                id: log.id,
                status: log.status,
                action: log.action,
                message: log.message,
                previousExpiresAt:
                  log.previousExpiresAt?.toISOString() || null,
                nextExpiresAt: log.nextExpiresAt?.toISOString() || null,
                createdAt: log.createdAt.toISOString(),
              })),
            },
          }
        : null,
      vapi: vapiConfig
        ? {
            ...vapiConfig,
            apiKey: undefined,
            bolnaApiKey: undefined,
            managementMode: getWorkspaceVapiManagementMode(workspace.metadata),
            hasApiKey: Boolean(vapiConfig.apiKey),
            hasBolnaApiKey: Boolean(vapiConfig.bolnaApiKey),
          }
        : null,
      calling: vapiConfig
        ? {
            ...vapiConfig,
            apiKey: undefined,
            bolnaApiKey: undefined,
            managementMode: getWorkspaceVapiManagementMode(workspace.metadata),
            hasApiKey: Boolean(vapiConfig.apiKey),
            hasBolnaApiKey: Boolean(vapiConfig.bolnaApiKey),
          }
        : null,
      ai: aiConfig
        ? {
            id: aiConfig.id,
            provider: aiConfig.provider,
            model: normalizeChatModelForProvider(
              aiConfig.provider,
              aiConfig.model,
            ),
            embeddingProvider: effectiveEmbeddingTarget.provider,
            embeddingModel: effectiveEmbeddingTarget.model,
            chatSystemPrompt: aiConfig.chatSystemPrompt,
            followUpPrompt: aiConfig.followUpPrompt,
            hasApiKey: Boolean(resolvedChatConfig?.apiKey),
            hasEmbeddingApiKey: Boolean(resolvedEmbeddingConfig?.apiKey),
          }
        : null,
      aiConnection: {
        githubModelsUserLogin: aiConfig?.githubModelsUserLogin || null,
        githubModelsTokenExpiresAt:
          aiConfig?.githubModelsTokenExpiresAt?.toISOString() || null,
        hasGitHubConnection: Boolean(
          aiConfig?.githubModelsAccessToken ||
          aiConfig?.githubModelsRefreshTokenCiphertext,
        ),
      },
    });
  } catch (error) {
    logger.error("settings.getFailed", error);
    return NextResponse.json(
      { error: getErrorMessage(error) || "Failed to load settings" },
      { status: 500 },
    );
  }
}

export async function PUT(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { membership, error } = await getWorkspaceMembershipWithRole(
    user.id!,
    "ADMIN",
  );
  if (!membership) {
    return NextResponse.json(
      {
        error:
          error === "Forbidden" ? "Insufficient permissions" : "No workspace",
      },
      { status: error === "Forbidden" ? 403 : 404 },
    );
  }

  const workspaceId = membership.workspaceId;
  const body = await req.json();
  const { section } = body;
  let responsePayload: Record<string, unknown> = { status: "updated" };

  switch (section) {
    case "whatsapp": {
      const existing = await prisma.whatsAppConfig.findUnique({
        where: { workspaceId },
      });
      const incomingAccessToken = trimOrNull(body.accessToken);
      const metaAppId =
        trimOrNull(body.metaAppId) ||
        existing?.metaAppId ||
        null;

      const savedConfig = await prisma.whatsAppConfig.upsert({
        where: { workspaceId },
        create: {
          workspaceId,
          phoneNumberId: body.phoneNumberId,
          businessAccountId: body.businessAccountId,
          accessToken: incomingAccessToken || "",
          verifyToken: body.verifyToken,
          webhookSecret: trimOrNull(body.webhookSecret) || null,
          displayPhoneNumber: trimOrNull(body.displayPhoneNumber),
          metaAppId,
          isActive: body.isActive ?? true,
        },
        update: {
          phoneNumberId: body.phoneNumberId,
          businessAccountId: body.businessAccountId,
          accessToken:
            incomingAccessToken || existing?.accessToken || "",
          verifyToken:
            trimOrNull(body.verifyToken) || existing?.verifyToken || "",
          webhookSecret:
            trimOrNull(body.webhookSecret) ??
            existing?.webhookSecret ??
            null,
          displayPhoneNumber: trimOrNull(body.displayPhoneNumber),
          metaAppId,
          isActive: body.isActive,
        },
      });

      const tokenRenewal = await checkAndRenewWhatsAppAccessToken(savedConfig, {
        source: "settings_save",
        forceExchange: Boolean(incomingAccessToken),
        createInformationalLog: true,
      });
      responsePayload = {
        ...responsePayload,
        tokenRenewal: {
          status: tokenRenewal.status,
          renewed: tokenRenewal.renewed,
          expiresAt: tokenRenewal.expiresAt?.toISOString() || null,
          checkedAt: tokenRenewal.checkedAt.toISOString(),
          renewedAt: tokenRenewal.renewedAt?.toISOString() || null,
        },
      };

      if (tokenRenewal.renewed) {
        responsePayload.message = "WhatsApp config saved and Meta token renewed.";
      } else if (
        tokenRenewal.status === "FAILED" ||
        tokenRenewal.status === "INVALID" ||
        tokenRenewal.status === "MISSING_CREDENTIALS"
      ) {
        responsePayload.warning = `WhatsApp config saved, but token renewal is not healthy yet: ${tokenRenewal.message}`;
      }
      break;
    }

    case "calling":
    case "vapi": {
      const workspace = await prisma.workspace.findUnique({
        where: { id: workspaceId },
        select: { id: true, name: true, metadata: true },
      });
      if (!workspace) {
        return NextResponse.json(
          { error: "Workspace not found" },
          { status: 404 },
        );
      }

      const existing = await prisma.vapiConfig.findUnique({
        where: { workspaceId },
      });

      const callingProvider = normalizeAICallingProvider(body.callingProvider);
      const apiKey = trimOrNull(body.apiKey) || existing?.apiKey || null;
      const bolnaApiKey =
        trimOrNull(body.bolnaApiKey) || existing?.bolnaApiKey || null;
      const phoneNumberId =
        trimOrNull(body.phoneNumberId) || existing?.phoneNumberId || null;
      const assistantId =
        trimOrNull(body.assistantId) || existing?.assistantId || null;
      const isActive = body.isActive ?? true;

      if (callingProvider === "VAPI" && isActive && !apiKey) {
        return NextResponse.json(
          { error: "Vapi API key is required before enabling Vapi calls." },
          { status: 400 },
        );
      }

      if (callingProvider === "VAPI" && isActive && !phoneNumberId) {
        return NextResponse.json(
          { error: "Vapi Phone Number ID is required before enabling Vapi calls." },
          { status: 400 },
        );
      }

      if (callingProvider === "BOLNA" && isActive && !bolnaApiKey) {
        return NextResponse.json(
          { error: "Bolna API key is required before enabling Bolna calls." },
          { status: 400 },
        );
      }

      if (
        callingProvider === "BOLNA" &&
        isActive &&
        (!trimOrNull(body.bolnaAgentId) && !existing?.bolnaAgentId)
      ) {
        return NextResponse.json(
          { error: "Bolna Agent ID is required before enabling Bolna calls." },
          { status: 400 },
        );
      }

      if (
        callingProvider === "BOLNA" &&
        isActive &&
        (!trimOrNull(body.bolnaFromPhoneNumber) && !existing?.bolnaFromPhoneNumber)
      ) {
        return NextResponse.json(
          {
            error:
              "Bolna outbound phone number is required before enabling Bolna calls.",
          },
          { status: 400 },
        );
      }

      const managementMode =
        body.managementMode === "managed_in_vapi"
          ? "managed_in_vapi"
          : getWorkspaceVapiManagementMode(workspace.metadata);

      if (
        callingProvider === "VAPI" &&
        managementMode === "managed_in_vapi" &&
        isActive &&
        !assistantId
      ) {
        return NextResponse.json(
          {
            error:
              "Assistant ID is required when Vapi is managed in the Vapi dashboard.",
          },
          { status: 400 },
        );
      }

      const vapiData = {
        callingProvider,
        apiKey,
        publicKey: trimOrNull(body.publicKey) || existing?.publicKey || null,
        phoneNumberId,
        assistantName:
          trimOrNull(body.assistantName) || existing?.assistantName || null,
        assistantId,
        bolnaApiKey,
        bolnaAgentId: trimOrNull(body.bolnaAgentId) || existing?.bolnaAgentId || null,
        bolnaFromPhoneNumber:
          trimOrNull(body.bolnaFromPhoneNumber) ||
          existing?.bolnaFromPhoneNumber ||
          null,
        bolnaVoiceId: trimOrNull(body.bolnaVoiceId) || existing?.bolnaVoiceId || null,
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
          trimOrNull(body.voicemailMessage) || existing?.voicemailMessage || null,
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
        isActive,
      };

      const savedConfig = await prisma.vapiConfig.upsert({
        where: { workspaceId },
        create: {
          workspaceId,
          ...vapiData,
        },
        update: vapiData,
      });

      const metadata = mergeWorkspaceMetadataWithBusinessProfile({
        existingMetadata: workspace.metadata,
        vapiManagementMode: managementMode,
      });

      await prisma.workspace.update({
        where: { id: workspaceId },
        data: { metadata },
      });

      if (callingProvider === "BOLNA") {
        await prisma.vapiConfig.update({
          where: { workspaceId },
          data: {
            assistantSyncError: null,
            assistantLastSyncedAt: null,
          },
        });

        responsePayload = {
          ...responsePayload,
          provider: "BOLNA",
          synced: false,
          manualMode: true,
          assistantId: savedConfig.bolnaAgentId,
        };
        break;
      }

      if (managementMode === "managed_in_vapi") {
        await prisma.vapiConfig.update({
          where: { workspaceId },
          data: {
            assistantSyncError: null,
            assistantLastSyncedAt: null,
          },
        });

        responsePayload = {
          ...responsePayload,
          synced: false,
          manualMode: true,
          assistantId: savedConfig.assistantId,
        };
        break;
      }

      try {
        if (!apiKey) {
          throw new Error("Vapi API key is required before provisioning.");
        }
        const provisioned = await provisionWorkspaceVapiAssistant({
          workspaceId,
          workspaceName: workspace.name,
          config: {
            ...savedConfig,
            apiKey,
          },
          appBaseUrl: getAppBaseUrl(),
          serverSecret: process.env.VAPI_SERVER_SECRET,
        });

        await prisma.vapiConfig.update({
          where: { workspaceId },
          data: {
            assistantId: provisioned.assistantId,
            assistantLastSyncedAt: new Date(),
            assistantSyncError: null,
          },
        });

        responsePayload = {
          ...responsePayload,
          synced: true,
          assistantId: provisioned.assistantId,
        };
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Vapi assistant provisioning failed";

        await prisma.vapiConfig.update({
          where: { workspaceId },
          data: {
            assistantSyncError: message,
          },
        });

        responsePayload = {
          ...responsePayload,
          synced: false,
          warning: message,
        };
      }
      break;
    }

    case "ai": {
      const requestedProvider = normalizeChatProvider(body.provider);
      const requestedModel = trimOrNull(body.model);

      try {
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
        const nextProvider = requestedProvider;
        const providerChanged = Boolean(
          existing?.provider && existing.provider !== nextProvider,
        );
        const nextModel = normalizeChatModelForProvider(
          nextProvider,
          trimOrNull(body.model) || (!providerChanged ? existing?.model : null),
        );
        const githubRuntimeConfig =
          nextProvider === "GITHUB"
            ? {
                ...existing,
                provider: "GITHUB",
                apiKey:
                  existing?.provider === "GITHUB" ? existing.apiKey : null,
                model: nextModel,
              }
            : existing;
        const connectedGitHubApiKey =
          nextProvider === "GITHUB" && !trimOrNull(body.apiKey)
            ? await resolveChatConfig(workspaceId, githubRuntimeConfig)
                .then((config) => config.apiKey)
                .catch(() => null)
            : null;
        const apiKey =
          trimOrNull(body.apiKey) ||
          connectedGitHubApiKey ||
          (!providerChanged ? existing?.apiKey || null : null);

        if (!apiKey) {
          return NextResponse.json(
            { error: "LLM API key is required for the initial save." },
            { status: 400 },
          );
        }

        try {
          const validation = await validateWhatsAppAgentRuntime({
            provider: nextProvider,
            apiKey,
            model: nextModel,
          });

          responsePayload = {
            ...responsePayload,
            chatValidated: true,
            chatValidationMode: validation.mode,
            validatedProvider: validation.provider,
            validatedModel: validation.model,
            validatedToolNames: validation.toolNames,
          };
        } catch (error) {
          logger.warn("settings.ai.validationFailed", {
            workspaceId,
            provider: nextProvider,
            model: nextModel,
            errorMessage: getErrorMessage(error),
          });
          return NextResponse.json(
            {
              error: explainAISettingsError(error, nextProvider, nextModel),
            },
            { status: 400 },
          );
        }

        const nextEmbeddingProvider = normalizeEmbeddingProvider(
          body.embeddingProvider,
        );
        const embeddingProviderChanged = Boolean(
          existing?.embeddingProvider &&
          existing.embeddingProvider !== nextEmbeddingProvider,
        );
        const nextEmbeddingModel = getEffectiveEmbeddingTarget({
          embeddingProvider: nextEmbeddingProvider,
          embeddingModel:
            trimOrNull(body.embeddingModel) ||
            (!embeddingProviderChanged ? existing?.embeddingModel : null) ||
            getDefaultEmbeddingModel(nextEmbeddingProvider),
        }).model;
        const nextEmbeddingApiKey =
          trimOrNull(body.embeddingApiKey) ||
          (!embeddingProviderChanged
            ? existing?.embeddingApiKey || null
            : null);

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
            { status: 400 },
          );
        }

        const previousEmbeddingTarget = getEffectiveEmbeddingTarget(existing);
        const previousEmbeddingCredential =
          trimOrNull(existing?.embeddingApiKey) ||
          (existing?.embeddingProvider === existing?.provider &&
          (existing?.provider === "OPENAI" || existing?.provider === "OPENROUTER")
            ? trimOrNull(existing.apiKey)
            : null);
        const nextEmbeddingCredential =
          nextEmbeddingApiKey ||
          (nextEmbeddingProvider === nextProvider &&
          (nextProvider === "OPENAI" || nextProvider === "OPENROUTER")
            ? apiKey
            : null);
        const embeddingCredentialBecameAvailable = Boolean(
          !previousEmbeddingCredential && nextEmbeddingCredential,
        );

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

        const embeddingTargetChanged =
          previousEmbeddingTarget.provider !== nextEmbeddingProvider ||
          previousEmbeddingTarget.model !== nextEmbeddingModel;

        if (embeddingTargetChanged || embeddingCredentialBecameAvailable) {
          const reindexResult =
            await reindexWorkspaceKnowledgeBase(workspaceId);
          const reindexReason = embeddingTargetChanged
            ? "Embedding target changed"
            : "Embedding credentials were added";

          if (reindexResult.failed > 0) {
            responsePayload = {
              ...responsePayload,
              warning: `${reindexReason} and ${reindexResult.succeeded}/${reindexResult.total} knowledge documents were reindexed. ${reindexResult.failed} document(s) need attention in Knowledge Base.`,
            };
          } else if (reindexResult.total > 0) {
            responsePayload = {
              ...responsePayload,
              message: `${reindexReason} and ${reindexResult.total} knowledge document(s) were reindexed.`,
            };
          }
        }
        break;
      } catch (error) {
        logger.error("settings.ai.saveFailed", error, {
          workspaceId,
          provider: requestedProvider,
          model: requestedModel,
          databaseSchemaError: isDatabaseSchemaError(error),
        });
        return NextResponse.json(
          {
            error: explainAISettingsError(
              error,
              requestedProvider,
              requestedModel,
            ),
          },
          { status: isDatabaseSchemaError(error) ? 500 : 400 },
        );
      }
    }

    case "workspace": {
      const existingWorkspace = await prisma.workspace.findUnique({
        where: { id: workspaceId },
        select: { metadata: true, name: true },
      });
      if (!existingWorkspace) {
        return NextResponse.json(
          { error: "Workspace not found" },
          { status: 404 },
        );
      }

      const metadata = mergeWorkspaceMetadataWithBusinessProfile({
        existingMetadata: existingWorkspace.metadata,
        description:
          typeof body.description === "string" ? body.description : undefined,
        businessProfile:
          body.businessProfile && typeof body.businessProfile === "object"
            ? normalizeBusinessProfile(body.businessProfile)
            : undefined,
        agentArchitecture:
          body.agentArchitecture && typeof body.agentArchitecture === "object"
            ? normalizeAgentArchitecture(body.agentArchitecture)
            : undefined,
      });

      const workspace = await prisma.workspace.update({
        where: { id: workspaceId },
        data: {
          name: body.name,
          metadata,
        },
      });

      const vapiConfig = await prisma.vapiConfig.findUnique({
        where: { workspaceId },
      });
      const vapiManagementMode = getWorkspaceVapiManagementMode(
        workspace.metadata,
      );

      if (vapiConfig?.isActive && vapiManagementMode !== "managed_in_vapi") {
        try {
          const provisioned = await provisionWorkspaceVapiAssistant({
            workspaceId,
            workspaceName: workspace.name,
            config: vapiConfig,
            appBaseUrl: getAppBaseUrl(),
            serverSecret: process.env.VAPI_SERVER_SECRET,
          });

          await prisma.vapiConfig.update({
            where: { workspaceId },
            data: {
              assistantId: provisioned.assistantId,
              assistantLastSyncedAt: new Date(),
              assistantSyncError: null,
            },
          });
        } catch (error) {
          await prisma.vapiConfig.update({
            where: { workspaceId },
            data: {
              assistantSyncError:
                error instanceof Error
                  ? error.message
                  : "Assistant sync failed",
            },
          });
        }
      }
      break;
    }

    case "architecture": {
      const existingWorkspace = await prisma.workspace.findUnique({
        where: { id: workspaceId },
        select: { metadata: true },
      });
      if (!existingWorkspace) {
        return NextResponse.json(
          { error: "Workspace not found" },
          { status: 404 },
        );
      }

      const metadata = mergeWorkspaceMetadataWithBusinessProfile({
        existingMetadata: existingWorkspace.metadata,
        agentArchitecture:
          body.architecture && typeof body.architecture === "object"
            ? normalizeAgentArchitecture(body.architecture)
            : undefined,
      });

      await prisma.workspace.update({
        where: { id: workspaceId },
        data: { metadata },
      });
      break;
    }

    default:
      return NextResponse.json({ error: "Invalid section" }, { status: 400 });
  }

  createAuditLog({
    workspaceId,
    userId: user.id!,
    action: "settings.update",
    resource: "settings",
    details: `Updated ${section} settings`,
  }).catch(() => {});

  return NextResponse.json(responsePayload);
}
