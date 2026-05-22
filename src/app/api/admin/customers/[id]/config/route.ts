import { NextRequest, NextResponse } from "next/server";

import { requireSuperAdmin } from "@/lib/admin";
import { getEffectiveEmbeddingTarget } from "@/lib/ai/embeddings";
import {
  handleAiConfigSection,
  handleCallingConfigSection,
  handleWhatsAppConfigSection,
  type AdminConfigSectionResult,
} from "@/lib/admin/customer-config-sections";
import { prisma } from "@/lib/db";

function mask(value: string | null | undefined) {
  if (!value) return null;
  if (value.length <= 4) return "****";
  return `****${value.slice(-4)}`;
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

  let sectionResult: AdminConfigSectionResult;
  switch (section) {
    case "whatsapp":
      sectionResult = await handleWhatsAppConfigSection({ workspaceId, body });
      break;
    case "calling":
    case "vapi":
      sectionResult = await handleCallingConfigSection({ workspaceId, body });
      break;
    case "ai":
      sectionResult = await handleAiConfigSection({ workspaceId, body });
      break;
    default:
      return NextResponse.json({ error: "Invalid section" }, { status: 400 });
  }

  if (!sectionResult.ok) {
    return sectionResult.response;
  }

  if (sectionResult.responsePatch) {
    responsePayload = {
      ...responsePayload,
      ...sectionResult.responsePatch,
    };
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
