import { NextRequest, NextResponse } from "next/server";

import { createAuditLog } from "@/lib/audit";
import {
  getDefaultEmbeddingModel,
  getEffectiveEmbeddingTarget,
  resolveEmbeddingConfig,
} from "@/lib/ai/embeddings";
import { normalizeChatModelForProvider } from "@/lib/ai/model-defaults";
import { resolveChatConfig } from "@/lib/ai/runtime-config";
import { validateWhatsAppAgentRuntime } from "@/lib/ai/runtime-validation";
import { reindexWorkspaceKnowledgeBase } from "@/lib/ai/reindex";
import { prisma } from "@/lib/db";
import {
  getGitHubModelsCallbackUrl,
  isGitHubModelsDeviceFlowConfigured,
  isGitHubModelsWebFlowConfigured,
} from "@/lib/github-models-auth";
import { getWorkspaceMembershipWithRole } from "@/lib/permissions";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";
import { provisionWorkspaceVapiAssistant } from "@/lib/vapi";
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

// Save workspace settings (WhatsApp, Vapi, AI, Calendar configs)
export async function GET() {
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
      { error: error === "Forbidden" ? "Insufficient permissions" : "No workspace" },
      { status: error === "Forbidden" ? 403 : 404 }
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
        },
      },
      vapiConfig: {
        select: {
          id: true,
          publicKey: true,
          phoneNumberId: true,
          assistantName: true,
          assistantId: true,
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
          qualificationCriteria: true,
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

  const { whatsappConfig, vapiConfig, aiConfig, ...workspaceBase } = workspace;
  const [resolvedChatConfig, resolvedEmbeddingConfig] = await Promise.all([
    aiConfig
      ? resolveChatConfig(membership.workspaceId, aiConfig).catch(() => null)
      : Promise.resolve(null),
    aiConfig
      ? resolveEmbeddingConfig(membership.workspaceId, aiConfig).catch(() => null)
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
          hasWebhookSecret: Boolean(
            whatsappConfig.webhookSecret || process.env.META_APP_SECRET
          ),
        }
      : null,
    vapi: vapiConfig
      ? {
          ...vapiConfig,
          apiKey: undefined,
          managementMode: getWorkspaceVapiManagementMode(workspace.metadata),
          hasApiKey: Boolean(vapiConfig.apiKey),
        }
      : null,
    ai: aiConfig
      ? {
          id: aiConfig.id,
          provider: aiConfig.provider,
          model: aiConfig.model,
          embeddingProvider: aiConfig.embeddingProvider,
          embeddingModel: aiConfig.embeddingModel,
          chatSystemPrompt: aiConfig.chatSystemPrompt,
          followUpPrompt: aiConfig.followUpPrompt,
          qualificationCriteria: aiConfig.qualificationCriteria,
          hasApiKey: Boolean(resolvedChatConfig?.apiKey),
          hasEmbeddingApiKey: Boolean(resolvedEmbeddingConfig?.apiKey),
        }
      : null,
    aiConnection: {
      githubAppConfigured: isGitHubModelsDeviceFlowConfigured(),
      githubDeviceFlowConfigured: isGitHubModelsDeviceFlowConfigured(),
      githubWebFlowConfigured: isGitHubModelsWebFlowConfigured(),
      githubCallbackUrl: getGitHubModelsCallbackUrl(),
      githubModelsUserLogin: aiConfig?.githubModelsUserLogin || null,
      githubModelsTokenExpiresAt:
        aiConfig?.githubModelsTokenExpiresAt?.toISOString() || null,
      hasGitHubConnection: Boolean(
        aiConfig?.githubModelsAccessToken ||
          aiConfig?.githubModelsRefreshTokenCiphertext
      ),
    },
  });
}

export async function PUT(req: NextRequest) {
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
      { error: error === "Forbidden" ? "Insufficient permissions" : "No workspace" },
      { status: error === "Forbidden" ? 403 : 404 }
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

      await prisma.whatsAppConfig.upsert({
        where: { workspaceId },
        create: {
          workspaceId,
          phoneNumberId: body.phoneNumberId,
          businessAccountId: body.businessAccountId,
          accessToken: body.accessToken,
          verifyToken: body.verifyToken,
          webhookSecret: trimOrNull(body.webhookSecret) || process.env.META_APP_SECRET || null,
          displayPhoneNumber: trimOrNull(body.displayPhoneNumber),
          isActive: body.isActive ?? true,
        },
        update: {
          phoneNumberId: body.phoneNumberId,
          businessAccountId: body.businessAccountId,
          accessToken: trimOrNull(body.accessToken) || existing?.accessToken || "",
          verifyToken: trimOrNull(body.verifyToken) || existing?.verifyToken || "",
          webhookSecret:
            trimOrNull(body.webhookSecret) ??
            existing?.webhookSecret ??
            process.env.META_APP_SECRET ??
            null,
          displayPhoneNumber: trimOrNull(body.displayPhoneNumber),
          isActive: body.isActive,
        },
      });
      break;
    }

    case "vapi": {
      const workspace = await prisma.workspace.findUnique({
        where: { id: workspaceId },
        select: { id: true, name: true, metadata: true },
      });
      if (!workspace) {
        return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
      }

      const existing = await prisma.vapiConfig.findUnique({
        where: { workspaceId },
      });

      const apiKey =
        trimOrNull(body.apiKey) ||
        existing?.apiKey ||
        null;

      if (!apiKey) {
        return NextResponse.json(
          { error: "Vapi API key is required for the initial save." },
          { status: 400 }
        );
      }

      const managementMode =
        body.managementMode === "managed_in_vapi"
          ? "managed_in_vapi"
          : getWorkspaceVapiManagementMode(workspace.metadata);

      if (
        managementMode === "managed_in_vapi" &&
        (body.isActive ?? true) &&
        !trimOrNull(body.assistantId)
      ) {
        return NextResponse.json(
          {
            error:
              "Assistant ID is required when Vapi is managed in the Vapi dashboard.",
          },
          { status: 400 }
        );
      }

      const vapiData = {
        apiKey,
        publicKey: trimOrNull(body.publicKey),
        phoneNumberId: trimOrNull(body.phoneNumberId),
        assistantName: trimOrNull(body.assistantName),
        assistantId: trimOrNull(body.assistantId) || existing?.assistantId || null,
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
        isActive: body.isActive ?? true,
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
        const provisioned = await provisionWorkspaceVapiAssistant({
          workspaceId,
          workspaceName: workspace.name,
          config: savedConfig,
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
        nextProvider === "GITHUB" && !trimOrNull(body.apiKey)
          ? await resolveChatConfig(workspaceId, githubRuntimeConfig).then(
              (config) => config.apiKey
            ).catch(() => null)
          : null;
      const apiKey =
        trimOrNull(body.apiKey) ||
        connectedGitHubApiKey ||
        (!providerChanged ? existing?.apiKey || null : null);

      if (!apiKey) {
        return NextResponse.json(
          { error: "LLM API key is required for the initial save." },
          { status: 400 }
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
        return NextResponse.json(
          {
            error:
              error instanceof Error
                ? error.message
                : "The selected AI provider/model could not complete the WhatsApp chat agent validation flow.",
          },
          { status: 400 }
        );
      }

      const nextEmbeddingProvider =
        body.embeddingProvider === "OPENROUTER" ||
        body.embeddingProvider === "GITHUB" ||
        body.embeddingProvider === "GEMINI"
          ? body.embeddingProvider
          : "OPENAI";
      const embeddingProviderChanged = Boolean(
        existing?.embeddingProvider &&
          existing.embeddingProvider !== nextEmbeddingProvider
      );
      const nextEmbeddingModel =
        trimOrNull(body.embeddingModel) ||
        getDefaultEmbeddingModel(nextEmbeddingProvider);
      const nextEmbeddingApiKey =
        trimOrNull(body.embeddingApiKey) ||
        (!embeddingProviderChanged ? existing?.embeddingApiKey || null : null);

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
          qualificationCriteria: body.qualificationCriteria || null,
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
          qualificationCriteria: body.qualificationCriteria || null,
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
            warning: `Embedding target changed and ${reindexResult.succeeded}/${reindexResult.total} knowledge documents were reindexed. ${reindexResult.failed} document(s) need attention in Knowledge Base.`,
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

    case "workspace": {
      const existingWorkspace = await prisma.workspace.findUnique({
        where: { id: workspaceId },
        select: { metadata: true, name: true },
      });
      if (!existingWorkspace) {
        return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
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
      const vapiManagementMode = getWorkspaceVapiManagementMode(workspace.metadata);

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
                error instanceof Error ? error.message : "Assistant sync failed",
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
        return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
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
