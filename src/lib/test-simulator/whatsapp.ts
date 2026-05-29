import { NextResponse } from "next/server";

import { resolveChatConfig } from "@/lib/ai/runtime-config";
import { prisma } from "@/lib/db";
import { isMockValue } from "@/lib/mock-mode";
import { handleIncomingMessage } from "@/lib/services/whatsapp-agent";
import { isProduction } from "@/lib/test-simulator/auth";
import {
  hasUsableWhatsAppSendConfig,
  normalizeWhatsAppProvider,
} from "@/lib/whatsapp";
export async function getSimulatorDeliveryReadiness(workspaceId: string) {
  const [aiConfig, waConfig] = await Promise.all([
    prisma.aIConfig.findUnique({
      where: { workspaceId },
      select: {
        provider: true,
        apiKey: true,
        model: true,
        githubModelsAccessToken: true,
        githubModelsRefreshTokenCiphertext: true,
        githubModelsTokenExpiresAt: true,
        githubModelsRefreshTokenExpiresAt: true,
      },
    }),
    prisma.whatsAppConfig.findUnique({
      where: { workspaceId },
      select: {
        isActive: true,
        provider: true,
        accessToken: true,
        phoneNumberId: true,
        ycloudApiKey: true,
        ycloudFromPhone: true,
      },
    }),
  ]);

  const runtimeAiConfig = aiConfig
    ? await resolveChatConfig(workspaceId, aiConfig).catch(() => null)
    : null;
  const hasAIConfig = Boolean(runtimeAiConfig?.apiKey);
  const hasWhatsAppConfig = Boolean(
    waConfig?.isActive && hasUsableWhatsAppSendConfig(waConfig)
  );
  const whatsappProvider = normalizeWhatsAppProvider(waConfig?.provider);
  const usingMockWhatsAppConfig = Boolean(
    waConfig &&
      (whatsappProvider === "YCLOUD"
        ? isMockValue(waConfig.ycloudApiKey) ||
          isMockValue(waConfig.ycloudFromPhone)
        : isMockValue(waConfig.accessToken) ||
          isMockValue(waConfig.phoneNumberId))
  );

  let pipelineError: string | null = null;
  if (!hasAIConfig) {
    pipelineError =
      "No usable AI runtime was resolved. Configure the workspace provider in Settings -> AI and connect GitHub or save the matching provider key there.";
  } else if (!hasWhatsAppConfig) {
    pipelineError =
      "No active WhatsApp configuration found for this workspace.";
  } else if (isProduction() && usingMockWhatsAppConfig) {
    pipelineError =
      "This workspace is still using mock WhatsApp credentials, so production test sends cannot reach a real phone.";
  }

  return {
    hasAIConfig,
    hasWhatsAppConfig,
    whatsappProvider,
    usingMockWhatsAppConfig,
    pipelineError,
  };
}

export async function handleWhatsAppSimulation(body: {
  workspaceId: string;
  phone: string;
  name?: string;
  message: string;
}) {
  const { workspaceId, phone, name, message } = body;

  if (!workspaceId || !phone || !message) {
    return NextResponse.json(
      { error: "Missing required fields: workspaceId, phone, message" },
      { status: 400 }
    );
  }

  // Verify workspace exists
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
  });
  if (!workspace) {
    return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  }

  // Upsert lead
  let lead = await prisma.lead.findUnique({
    where: {
      workspaceId_whatsappPhone: { workspaceId, whatsappPhone: phone },
    },
  });

  if (!lead) {
    lead = await prisma.lead.create({
      data: {
        workspaceId,
        whatsappPhone: phone,
        whatsappName: name || "Test User",
        status: "NEW",
      },
    });
  }

  // Find or create conversation
  let conversation = await prisma.conversation.findFirst({
    where: { workspaceId, leadId: lead.id, isActive: true },
  });

  if (!conversation) {
    conversation = await prisma.conversation.create({
      data: {
        workspaceId,
        leadId: lead.id,
        channel: "WHATSAPP",
      },
    });
  }

  // Save incoming message
  const savedMessage = await prisma.message.create({
    data: {
      conversationId: conversation.id,
      role: "USER",
      content: message,
      whatsappMsgId: `sim_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    },
  });

  const {
    hasAIConfig,
    hasWhatsAppConfig,
    whatsappProvider,
    usingMockWhatsAppConfig,
    pipelineError: readinessError,
  } = await getSimulatorDeliveryReadiness(workspaceId);
  let pipelineTriggered = false;
  let pipelineError = readinessError;

  if (hasAIConfig && !pipelineError) {
    // Trigger the AI pipeline directly
    try {
      await handleIncomingMessage({
        workspaceId,
        leadId: lead.id,
        conversationId: conversation.id,
        messageContent: message,
        contactPhone: phone,
        contactName: name || "Test User",
      });
      pipelineTriggered = true;
    } catch (e: any) {
      pipelineError = e?.message || "Pipeline trigger failed.";
      console.warn("Pipeline trigger failed:", pipelineError);
    }
  }

  // Capture post-pipeline memory state for diagnostics
  let memorySnapshot = null;
  let updatedLead = null;
  try {
    const { getLeadInteractionMemory } = await import("@/lib/lead-interaction-memory");
    const memory = await getLeadInteractionMemory({
      workspaceId,
      leadId: lead.id,
      recentMessageLimit: 5,
      oldestMessageLimit: 0,
      outboundLimit: 3,
      callLimit: 1,
      bookingLimit: 1,
      timelineLimit: 3,
    });
    memorySnapshot = {
      lastAssistantAction: memory.lastAssistantAction || null,
      durableMemorySummary: memory.durableMemory?.summary || null,
      totals: memory.totals,
      recentMessageCount: memory.recentMessages.length,
    };
    updatedLead = await prisma.lead.findUnique({
      where: { id: lead.id },
      select: { status: true, score: true, name: true },
    });
  } catch {
    // non-critical diagnostic
  }
  return NextResponse.json({
    success: true,
    simulation: "whatsapp_message",
    data: {
      leadId: lead.id,
      conversationId: conversation.id,
      messageId: savedMessage.id,
      pipelineTriggered,
      hasAIConfig,
      hasWhatsAppConfig,
      whatsappProvider,
      usingMockWhatsAppConfig,
      pipelineError,
      deliveryNote: pipelineTriggered
        ? "Message saved and the outbound WhatsApp reply was triggered."
        : pipelineError || "Message saved, but the AI pipeline did not complete.",
      note: pipelineTriggered
        ? "Message saved and the outbound WhatsApp reply was triggered."
        : "Message saved, but no usable AI runtime was resolved for the configured provider.",
      diagnostics: {
        memorySnapshot,
        leadStateAfter: updatedLead,
        conversationContinuity: {
          isExistingLead: Boolean(lead.createdAt < savedMessage.createdAt),
          hasLastAssistantAction: Boolean(memorySnapshot?.lastAssistantAction),
          hasDurableMemory: Boolean(memorySnapshot?.durableMemorySummary),
          totalPriorMessages: memorySnapshot?.totals?.messageCount || 0,
        },
      },
    },
  });
}
