/**
 * Core service layer — replaces Inngest for all business logic execution.
 * Called directly from API routes / webhooks. No external queue dependency.
 */

import { prisma } from "@/lib/db";
import {
  qualifyLead,
  buildConversationMessages,
  DEFAULT_QUALIFICATION_SYSTEM_PROMPT,
} from "@/lib/ai/qualify";
import type { LLMProvider } from "@/lib/ai/llm";
import { buildUnifiedContext } from "@/lib/ai/context";
import { generateFollowUp, DEFAULT_FOLLOW_UP_PROMPT } from "@/lib/ai/follow-up";
import { resolveEmbeddingConfig } from "@/lib/ai/embeddings";
import { resolveChatConfig } from "@/lib/ai/runtime-config";
import { readKnowledgeBaseFile } from "@/lib/knowledge-storage";
import { createWhatsAppClient } from "@/lib/whatsapp";
import {
  isWithin24HourWindow,
  generateTemplateVariables,
  sendTemplateMessage,
} from "@/lib/whatsapp-templates";
import {
  buildOutboundAssistantOverrides,
  createVapiCall,
  provisionWorkspaceVapiAssistant,
} from "@/lib/vapi";
import { createCalendarClient } from "@/lib/calendar";
import type { CalendarProvider } from "@/lib/calendar";
import { createCrmClient } from "@/lib/crm";
import type { CrmLeadData, CrmProvider } from "@/lib/crm";
import {
  processTextDocument,
  processPDFDocument,
  processCSVDocument,
  processTXTDocument,
} from "@/lib/ai/rag";
import {
  buildAssetCatalogText,
  sendBusinessAssetMessage,
} from "@/lib/business-assets";
import { createOutboundMessageRecord } from "@/lib/automation/outbound";
import { touchLeadAutomationState } from "@/lib/automation/jobs";
import { recordLeadTimelineEvent, refreshLeadMemory } from "@/lib/automation/memory";
import { composeChannelSystemPrompt } from "@/lib/ai/prompting";
import {
  getWorkspaceAgentArchitecture,
  getWorkspaceBusinessProfile,
  getWorkspaceVapiManagementMode,
} from "@/lib/workspace-profile";
import { validateSequenceDefinition } from "@/lib/sequences/validation";
import { createLogger } from "@/lib/logging";

const logger = createLogger({ component: "pipeline" });

function getAppBaseUrl() {
  return (
    process.env.APP_URL ||
    process.env.NEXTAUTH_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
}

// ─── HANDLE INCOMING WHATSAPP MESSAGE ─────────────────────────
export async function handleIncomingMessage(data: {
  workspaceId: string;
  leadId: string;
  conversationId: string;
  messageContent: string;
  contactPhone: string;
  contactName?: string;
}) {
  const { workspaceId, leadId, conversationId, messageContent, contactPhone } = data;
  const timer = logger.startTimer("handleIncomingMessage", {
    workspaceId,
    leadId,
    conversationId,
    contactPhone,
    messageLength: messageContent.length,
  });

  // 1. Get workspace config
  const [aiConfig, waConfig, workspace] = await Promise.all([
    prisma.aIConfig.findUnique({ where: { workspaceId } }),
    prisma.whatsAppConfig.findUnique({ where: { workspaceId } }),
    prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: { name: true, metadata: true },
    }),
  ]);
  if (!aiConfig || !waConfig || !workspace) {
    const error = new Error("Workspace not configured");
    timer.fail(error);
    throw error;
  }
  const architecture = getWorkspaceAgentArchitecture(workspace.metadata);
  logger.info("handleIncomingMessage.contextLoaded", {
    workspaceId,
    leadId,
    conversationId,
    aiProvider: aiConfig.provider,
    aiModel: aiConfig.model,
    whatsappQualificationEnabled: architecture.whatsappQualification.enabled,
  });

  if (!architecture.whatsappQualification.enabled) {
    await touchLeadAutomationState({
      workspaceId,
      leadId,
      status: "HANDOFF_REQUIRED",
      patch: {
        handoffReason: architecture.whatsappQualification.allowHumanHandoff
          ? "CUSTOMER_REQUESTED_HUMAN"
          : null,
        replyRequired: false,
        lastAiDecision: {
          source: "architecture",
          layer: "whatsappQualification",
          action: "disabled",
        },
      },
    });
    timer.success({ skipped: true, reason: "whatsapp_qualification_disabled" });
    return { skipped: true };
  }

  // 2. Build unified context (chat history + call outcomes + KB)
  const unifiedCtx = await buildUnifiedContext(
    workspaceId,
    leadId,
    messageContent
  );
  logger.info("handleIncomingMessage.unifiedContextBuilt", {
    workspaceId,
    leadId,
    chatHistoryCount: unifiedCtx.chatHistory.length,
    hasKnowledgeContext: Boolean(unifiedCtx.knowledgeContext),
    knowledgeMatchCount: unifiedCtx.knowledgeMatches.length,
    knowledgeMatchTitles: unifiedCtx.knowledgeMatches.map((match) => match.title),
    hasCallContext: Boolean(unifiedCtx.callContext),
    assetCount: unifiedCtx.businessAssets.length,
  });

  // 3. Qualify the lead using full context
  const chatMessages = buildConversationMessages(
    unifiedCtx.chatHistory.map((m) => ({
      role: m.role,
      content: m.content,
    }))
  );

  // Inject call context into the KB context so the qualifier knows about calls
  let enrichedKB = unifiedCtx.knowledgeContext || "";
  if (unifiedCtx.callContext) {
    enrichedKB += `\n\nPREVIOUS CALL OUTCOMES:\n${unifiedCtx.callContext}`;
  }
  if (unifiedCtx.businessAssets.length > 0) {
    enrichedKB += `\n\nBUSINESS IMAGE ASSET CATALOG:\n${buildAssetCatalogText(
      unifiedCtx.businessAssets
    )}`;
  }

  const qualificationPrompt = composeChannelSystemPrompt({
    channel: "WHATSAPP_QUALIFICATION",
    basePrompt: aiConfig.chatSystemPrompt || DEFAULT_QUALIFICATION_SYSTEM_PROMPT,
    workspaceName: workspace.name,
    businessProfile: getWorkspaceBusinessProfile(workspace.metadata),
    agentArchitecture: architecture,
  });
  const runtimeAiConfig = await resolveChatConfig(workspaceId, aiConfig);

  let qualification: Awaited<ReturnType<typeof qualifyLead>>;
  try {
    qualification = await qualifyLead(
      runtimeAiConfig.provider as LLMProvider,
      runtimeAiConfig.apiKey,
      runtimeAiConfig.model,
      chatMessages,
      enrichedKB,
      qualificationPrompt,
      {
        latestUserMessage: messageContent,
        knowledgeSourceTitles: unifiedCtx.knowledgeMatches.map((match) => match.title),
      }
    );
  } catch (error) {
    logger.error("handleIncomingMessage.qualificationFailed", error, {
      workspaceId,
      leadId,
      conversationId,
      provider: runtimeAiConfig.provider,
      model: runtimeAiConfig.model,
    });
    timer.fail(error, { stage: "qualification" });
    throw new Error(
      `Qualification failed: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  }
  logger.info("handleIncomingMessage.qualificationCompleted", {
    workspaceId,
    leadId,
    conversationId,
    status: qualification.status,
    score: qualification.score,
    nextAction: qualification.nextAction,
    hasAssetSuggestion: Boolean(qualification.assetId),
  });

  const groundedReply = applyKnowledgeGroundingFallback({
    latestUserMessage: messageContent,
    suggestedResponse: qualification.suggestedResponse,
    knowledgeMatches: unifiedCtx.knowledgeMatches,
  });
  if (groundedReply.applied) {
    qualification.suggestedResponse = groundedReply.response;
    qualification.reasoning = qualification.reasoning
      ? `${qualification.reasoning} | KB fallback applied`
      : "KB fallback applied";
    logger.info("handleIncomingMessage.knowledgeGroundingApplied", {
      workspaceId,
      leadId,
      conversationId,
      reason: groundedReply.reason,
      knowledgeMatchCount: unifiedCtx.knowledgeMatches.length,
      knowledgeMatchTitles: unifiedCtx.knowledgeMatches.map((match) => match.title),
      responsePreview: groundedReply.response,
    });
  }

  // 4. Update lead with qualification data
  const updateData: Record<string, any> = {
    score: qualification.score,
    metadata: qualification.extractedInfo,
  };

  if (qualification.extractedInfo.name) updateData.name = qualification.extractedInfo.name;
  if (qualification.extractedInfo.email) updateData.email = qualification.extractedInfo.email;
  if (qualification.extractedInfo.company) updateData.company = qualification.extractedInfo.company;

  switch (qualification.status) {
    case "QUALIFIED": updateData.status = "QUALIFIED"; break;
    case "INTERESTED": updateData.status = "INTERESTED"; break;
    case "NOT_INTERESTED": updateData.status = "NOT_INTERESTED"; break;
    default: updateData.status = "QUALIFYING";
  }

  await prisma.lead.update({ where: { id: leadId }, data: updateData });
  logger.info("handleIncomingMessage.leadUpdated", {
    workspaceId,
    leadId,
    updatedStatus: updateData.status || null,
    updatedFields: Object.keys(updateData),
  });

  if (updateData.status) {
    await recordLeadTimelineEvent({
      workspaceId,
      leadId,
      type: "LEAD_STATUS_UPDATED",
      source: "WHATSAPP_AI",
      summary: `Lead status updated to ${String(updateData.status).toLowerCase()} after inbound WhatsApp processing.`,
      conversationId,
      details: {
        score: qualification.score,
        nextAction: qualification.nextAction,
        extractedInfo: qualification.extractedInfo,
      },
    });
  }

  // 5. CRM sync if lead is qualified
  if (
    qualification.status === "QUALIFIED" &&
    architecture.whatsappQualification.allowCrmSyncOnQualified
  ) {
    logger.info("handleIncomingMessage.crmSyncQueued", {
      workspaceId,
      leadId,
      trigger: "qualified",
    });
    syncLeadToCrm({ workspaceId, leadId, trigger: "qualified" }).catch((e) =>
      logger.error("handleIncomingMessage.crmSyncFailed", e, {
        workspaceId,
        leadId,
        trigger: "qualified",
      })
    );
  }

  // 6. Send response via WhatsApp
  const waClient = createWhatsAppClient(waConfig.accessToken, waConfig.phoneNumberId);
  try {
    if (
      qualification.assetId &&
      architecture.whatsappQualification.allowAssetSelection
    ) {
      await sendBusinessAssetMessage({
        workspaceId,
        leadId,
        conversationId,
        assetId: qualification.assetId,
        to: contactPhone,
        client: waClient,
        caption: qualification.suggestedResponse,
        sendMode: "chatbot_asset",
      });
      logger.info("handleIncomingMessage.assetReplySent", {
        workspaceId,
        leadId,
        conversationId,
        assetId: qualification.assetId,
      });
    } else {
      const msgId = await waClient.sendTextMessage(
        contactPhone,
        qualification.suggestedResponse
      );
      await prisma.message.create({
        data: {
          conversationId,
          role: "ASSISTANT",
          content: qualification.suggestedResponse,
          whatsappMsgId: msgId,
        },
      });
      await createOutboundMessageRecord({
        workspaceId,
        leadId,
        conversationId,
        externalMessageId: msgId,
        sendMode: "chatbot_free_text",
        content: qualification.suggestedResponse,
      });
      logger.info("handleIncomingMessage.textReplySent", {
        workspaceId,
        leadId,
        conversationId,
        outboundMessageId: msgId,
        responseLength: qualification.suggestedResponse.length,
      });
    }
  } catch (error) {
    logger.error("handleIncomingMessage.replySendFailed", error, {
      workspaceId,
      leadId,
      conversationId,
      assetId: qualification.assetId || null,
      phoneNumberId: waConfig.phoneNumberId,
    });
    timer.fail(error, { stage: "whatsapp_reply_send" });
    throw new Error(
      `WhatsApp reply send failed: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  }

  // 7. Handle next action
  if (
    qualification.nextAction === "BOOK_CALL" &&
    architecture.whatsappQualification.allowAutoBooking
  ) {
    await handleAutoBook(workspaceId, leadId, contactPhone, qualification, waClient);
    await touchLeadAutomationState({
      workspaceId,
      leadId,
      status: "COMPLETED",
      patch: {
        lastOutboundAt: new Date(),
        lastAiDecision: qualification,
      },
    });
    logger.info("handleIncomingMessage.autoBooked", {
      workspaceId,
      leadId,
      conversationId,
    });
  } else if (
    qualification.nextAction === "BOOK_CALL" &&
    !architecture.whatsappQualification.allowAutoBooking
  ) {
    await touchLeadAutomationState({
      workspaceId,
      leadId,
      status: architecture.whatsappQualification.allowHumanHandoff
        ? "HANDOFF_REQUIRED"
        : "ACTIVE",
      patch: {
        lastOutboundAt: new Date(),
        handoffReason: architecture.whatsappQualification.allowHumanHandoff
          ? "HIGH_VALUE_LEAD"
          : null,
        lastAiDecision: qualification,
      },
    });
    logger.info("handleIncomingMessage.bookingEscalated", {
      workspaceId,
      leadId,
      conversationId,
      handoffEnabled: architecture.whatsappQualification.allowHumanHandoff,
    });
  } else if (
    qualification.nextAction === "FOLLOW_UP" &&
    architecture.whatsappQualification.allowSequenceEnrollment
  ) {
    const enrollment = await enrollInDefaultSequence(workspaceId, leadId);
    logger.info("handleIncomingMessage.sequenceEnrollmentEvaluated", {
      workspaceId,
      leadId,
      conversationId,
      sequenceId: enrollment?.sequenceId || null,
      enrollmentId: enrollment?.enrollmentId || null,
    });
    await touchLeadAutomationState({
      workspaceId,
      leadId,
      status: "ACTIVE",
      patch: {
        lastOutboundAt: new Date(),
        activeSequenceId: enrollment?.sequenceId || null,
        activeEnrollmentId: enrollment?.enrollmentId || null,
        lastAiDecision: qualification,
      },
    });
  } else {
    await touchLeadAutomationState({
      workspaceId,
      leadId,
      status: "ACTIVE",
      patch: {
        lastOutboundAt: new Date(),
        lastAiDecision: qualification,
      },
    });
  }

  await refreshLeadMemory({
    workspaceId,
    leadId,
    mode: "light",
  });

  timer.success({
    status: qualification.status,
    nextAction: qualification.nextAction,
  });
  return { qualification };
}

function applyKnowledgeGroundingFallback(input: {
  latestUserMessage: string;
  suggestedResponse: string;
  knowledgeMatches: Array<{
    title: string;
    label: string | null;
    sourceType: string;
    content: string;
    similarity: number;
  }>;
}) {
  if (!looksLikeKnowledgeQuestion(input.latestUserMessage)) {
    return {
      applied: false,
      response: input.suggestedResponse,
      reason: "not_a_factual_question",
    };
  }

  if (input.knowledgeMatches.length === 0) {
    return {
      applied: false,
      response: input.suggestedResponse,
      reason: "no_knowledge_matches",
    };
  }

  if (!isGenericKnowledgeMiss(input.suggestedResponse)) {
    return {
      applied: false,
      response: input.suggestedResponse,
      reason: "model_response_already_specific",
    };
  }

  const groundedReply = buildGroundedKnowledgeReply(input.knowledgeMatches);
  if (!groundedReply) {
    return {
      applied: false,
      response: input.suggestedResponse,
      reason: "no_grounded_snippet_available",
    };
  }

  return {
    applied: true,
    response: groundedReply,
    reason: "generic_response_replaced_with_kb_grounding",
  };
}

function looksLikeKnowledgeQuestion(message: string) {
  const trimmed = message.trim();
  if (!trimmed) {
    return false;
  }

  if (trimmed.includes("?")) {
    return true;
  }

  return /(?:^|\b)(what|which|where|when|why|how|price|pricing|cost|budget|location|amenities|amenity|configuration|bhk|sqft|sq\.?\s*ft|project|possession|availability|brochure|layout|floor plan|faq|documents|process|policy|contact|phone|email|investment|nri|yield|rental|management)(?:\b|$)/i.test(
    trimmed
  );
}

function isGenericKnowledgeMiss(response: string) {
  const normalized = response.toLowerCase().replace(/\s+/g, " ").trim();
  const genericPatterns = [
    "share a bit more",
    "share a little more",
    "could you share more",
    "tell me a bit more",
    "help you properly",
    "quick call",
    "walk through the details",
    "walk you through the details",
    "good fit",
    "happy to help",
    "i can follow up with a quick call",
    "what you're trying to solve",
    "arrange a quick call",
    "guide you properly",
  ];

  if (normalized.length < 70) {
    return true;
  }

  return genericPatterns.some((pattern) => normalized.includes(pattern));
}

function buildGroundedKnowledgeReply(
  matches: Array<{
    sourceType: string;
    content: string;
  }>
) {
  const snippets = Array.from(
    new Set(
      matches
        .map((match) => extractKnowledgeSnippet(match.sourceType, match.content))
        .filter(Boolean)
    )
  ).slice(0, 2);

  if (snippets.length === 0) {
    return "";
  }

  const joined =
    snippets.length === 1
      ? snippets[0]
      : `Here’s what I found: ${snippets.join(" ")}`;

  return `${joined} If you want, I can narrow this down further based on budget, location, or configuration.`
    .replace(/\s+/g, " ")
    .trim();
}

function extractKnowledgeSnippet(sourceType: string, content: string) {
  const cleaned = content.replace(/\r\n/g, "\n").trim();
  if (!cleaned) {
    return "";
  }

  if (sourceType === "CSV") {
    const rows = cleaned
      .split(/\n+/)
      .map((line) => line.replace(/^Row\s+\d+:\s*/i, "").trim())
      .filter(Boolean)
      .slice(0, 2);

    return trimSnippet(rows.join(" "));
  }

  const sentences = cleaned
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);

  return trimSnippet(sentences.slice(0, 2).join(" "));
}

function trimSnippet(value: string, maxLength = 320) {
  const normalized = value.replace(/\s+/g, " ").trim();
  if (!normalized) {
    return "";
  }

  if (normalized.length <= maxLength) {
    return normalized;
  }

  return `${normalized.slice(0, maxLength).trimEnd()}...`;
}

// ─── AUTO-BOOK A CALL ─────────────────────────────────────────
async function handleAutoBook(
  workspaceId: string,
  leadId: string,
  contactPhone: string,
  qualification: any,
  waClient: any
) {
  const result = await bookLeadUsingCalendar({
    workspaceId,
    leadId,
    attendeeName: qualification.extractedInfo.name,
    attendeeEmail: qualification.extractedInfo.email,
    notes: `Auto-booked from WhatsApp qualification.\nScore: ${qualification.score}`,
    source: "WHATSAPP",
    title: `Call with ${qualification.extractedInfo.name || "Lead"}`,
  });

  if (!result.success || !result.booking) {
    return;
  }

  const bookingMsg = formatBookingConfirmation(result.booking.startTime, result.booking.meetingLink);
  const msgId = await waClient.sendTextMessage(contactPhone, bookingMsg);
  const conversation = await prisma.conversation.findFirst({
    where: { workspaceId, leadId, isActive: true },
    orderBy: { updatedAt: "desc" },
  });
  await createOutboundMessageRecord({
    workspaceId,
    leadId,
    conversationId: conversation?.id,
    externalMessageId: msgId,
    sendMode: "booking_confirmation",
    content: bookingMsg,
  });
}

export async function bookLeadUsingCalendar(input: {
  workspaceId: string;
  leadId: string;
  attendeeName?: string;
  attendeeEmail?: string;
  preferredDate?: string;
  preferredTimeWindow?: string;
  notes?: string;
  title?: string;
  source: "WHATSAPP" | "VAPI" | "MANUAL";
}) {
  const timer = logger.startTimer("bookLeadUsingCalendar", {
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    source: input.source,
    preferredDate: input.preferredDate || null,
    preferredTimeWindow: input.preferredTimeWindow || null,
  });
  const [lead, calConfig, existingBooking] = await Promise.all([
    prisma.lead.findUnique({ where: { id: input.leadId } }),
    prisma.calendarConfig.findFirst({
      where: { workspaceId: input.workspaceId, isActive: true },
    }),
    prisma.booking.findFirst({
      where: {
        leadId: input.leadId,
        startTime: { gte: new Date() },
        status: "CONFIRMED",
      },
      orderBy: { startTime: "asc" },
    }),
  ]);

  if (existingBooking) {
    timer.success({
      success: true,
      alreadyBooked: true,
      bookingId: existingBooking.id,
    });
    return {
      success: true,
      booking: existingBooking,
      alreadyBooked: true,
    };
  }

  if (!lead || !calConfig) {
    timer.success({
      success: false,
      reason: !lead ? "lead_not_found" : "calendar_not_configured",
    });
    return {
      success: false,
      reason: !lead ? "Lead not found" : "Calendar is not configured",
    };
  }

  const calClient = createCalendarClient(
    calConfig.provider as CalendarProvider,
    calConfig.accessToken,
    calConfig.refreshToken,
    calConfig.calendarId || undefined
  );

  const slot = await findBestBookingSlot(calClient, {
    preferredDate: input.preferredDate,
    preferredTimeWindow: input.preferredTimeWindow,
  });

  if (!slot) {
    timer.success({
      success: false,
      reason: "no_slots_available",
    });
    return {
      success: false,
      reason: "No suitable slots were available in the next 7 days",
    };
  }

  const title = input.title || `Call with ${input.attendeeName || lead.name || lead.whatsappName || "Lead"}`;
  const descriptionLines = [
    `Lead: ${lead.name || lead.whatsappName || "Unknown"}`,
    `Phone: ${lead.whatsappPhone}`,
    lead.company ? `Company: ${lead.company}` : "",
    input.notes ? `Notes: ${input.notes}` : "",
  ].filter(Boolean);

  const bookingResult = await calClient.createBooking({
    title,
    description: descriptionLines.join("\n"),
    startTime: slot.start,
    endTime: slot.end,
    attendeeEmail: input.attendeeEmail || lead.email || undefined,
    attendeeName:
      input.attendeeName || lead.name || lead.whatsappName || undefined,
  });

  const booking = await prisma.booking.create({
    data: {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      calendarEventId: bookingResult.eventId,
      title,
      startTime: slot.start,
      endTime: slot.end,
      meetingLink: bookingResult.meetingLink || bookingResult.htmlLink,
      notes: input.notes || null,
      source: input.source,
      metadata: {
        preferredDate: input.preferredDate || null,
        preferredTimeWindow: input.preferredTimeWindow || null,
      },
    },
  });

  await prisma.lead.update({
    where: { id: input.leadId },
    data: { status: "BOOKED" },
  });

  await recordLeadTimelineEvent({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    type: "BOOKING_CREATED",
    source: input.source,
    summary: `Booking created for ${slot.start.toISOString()} via ${input.source.toLowerCase()}.`,
    bookingId: booking.id,
    occurredAt: booking.createdAt,
    details: {
      bookingId: booking.id,
      startTime: booking.startTime.toISOString(),
      endTime: booking.endTime.toISOString(),
      meetingLink: booking.meetingLink,
      source: input.source,
      attendeeEmail: input.attendeeEmail || lead.email || null,
    },
  });

  await recordLeadTimelineEvent({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    type: "LEAD_STATUS_UPDATED",
    source: input.source,
    summary: "Lead status updated to booked after successful booking creation.",
    bookingId: booking.id,
    occurredAt: booking.createdAt,
    details: {
      status: "BOOKED",
      bookingId: booking.id,
    },
  });

  await prisma.sequenceEnrollment.updateMany({
    where: {
      leadId: input.leadId,
      status: "ACTIVE",
    },
    data: {
      status: "COMPLETED",
      completedAt: new Date(),
    },
  });

  syncLeadToCrm({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    trigger: "booked",
  }).catch((error) =>
    logger.error("bookLeadUsingCalendar.crmSyncFailed", error, {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      trigger: "booked",
    })
  );

  await refreshLeadMemory({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    mode: "full",
  });

  timer.success({
    success: true,
    alreadyBooked: false,
    bookingId: booking.id,
    startTime: booking.startTime,
  });
  return {
    success: true,
    booking,
    alreadyBooked: false,
  };
}

async function findBestBookingSlot(
  calClient: ReturnType<typeof createCalendarClient>,
  options: {
    preferredDate?: string;
    preferredTimeWindow?: string;
  }
) {
  const requestedDate = parsePreferredDate(options.preferredDate);

  for (let offset = 0; offset < 7; offset += 1) {
    const day = requestedDate ? new Date(requestedDate) : new Date();
    day.setHours(0, 0, 0, 0);
    day.setDate(day.getDate() + offset);

    const slots = await calClient.getAvailableSlots(day, 30);
    const matchingSlot = slots.find((slot) =>
      matchesTimeWindow(slot.start, options.preferredTimeWindow)
    );

    if (matchingSlot) {
      return matchingSlot;
    }

    if (requestedDate) {
      break;
    }
  }

  return null;
}

function parsePreferredDate(preferredDate?: string) {
  if (!preferredDate?.trim()) {
    return null;
  }

  const parsed = new Date(preferredDate);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return parsed;
}

function matchesTimeWindow(date: Date, preferredTimeWindow?: string) {
  if (!preferredTimeWindow || preferredTimeWindow === "anytime") {
    return true;
  }

  const hour = date.getHours();

  switch (preferredTimeWindow) {
    case "morning":
      return hour >= 9 && hour < 12;
    case "afternoon":
      return hour >= 12 && hour < 17;
    case "evening":
      return hour >= 17 && hour < 21;
    default:
      return true;
  }
}

function formatBookingConfirmation(startTime: Date, meetingLink?: string | null) {
  return `Great! I've booked a call for you on ${startTime.toLocaleDateString()} at ${startTime.toLocaleTimeString()}.${meetingLink ? ` Meeting link: ${meetingLink}` : ""}`;
}

// ─── ENROLL IN DEFAULT FOLLOW-UP SEQUENCE ─────────────────────
async function enrollInDefaultSequence(workspaceId: string, leadId: string) {
  const timer = logger.startTimer("enrollInDefaultSequence", {
    workspaceId,
    leadId,
  });
  const defaultSequence = await prisma.sequence.findFirst({
    where: { workspaceId, isDefault: true, isActive: true },
  });
  if (!defaultSequence) {
    timer.success({ enrolled: false, reason: "no_default_sequence" });
    return null;
  }

  const existing = await prisma.sequenceEnrollment.findFirst({
    where: { leadId, sequenceId: defaultSequence.id, status: "ACTIVE" },
  });
  if (existing) {
    timer.success({
      enrolled: true,
      reusedEnrollment: true,
      sequenceId: defaultSequence.id,
      enrollmentId: existing.id,
    });
    return { sequenceId: defaultSequence.id, enrollmentId: existing.id };
  }

  const enrollment = await prisma.sequenceEnrollment.create({
    data: {
      sequenceId: defaultSequence.id,
      leadId,
      status: "ACTIVE",
    },
  });

  // Start the sequence immediately and wait for the first execution path.
  try {
    await startSequence({
      workspaceId,
      sequenceId: defaultSequence.id,
      enrollmentId: enrollment.id,
    });
  } catch (error) {
    logger.error("enrollInDefaultSequence.startFailed", error, {
      workspaceId,
      leadId,
      sequenceId: defaultSequence.id,
      enrollmentId: enrollment.id,
    });
  }

  timer.success({
    enrolled: true,
    reusedEnrollment: false,
    sequenceId: defaultSequence.id,
    enrollmentId: enrollment.id,
  });
  return { sequenceId: defaultSequence.id, enrollmentId: enrollment.id };
}

// ─── SEQUENCE STARTER ─────────────────────────────────────────
export async function startSequence(data: {
  workspaceId: string;
  sequenceId: string;
  enrollmentId: string;
}) {
  const { workspaceId, sequenceId, enrollmentId } = data;
  const timer = logger.startTimer("startSequence", {
    workspaceId,
    sequenceId,
    enrollmentId,
  });

  const startNode = await prisma.sequenceNode.findFirst({
    where: { sequenceId, type: "TRIGGER" },
  });
  if (!startNode) {
    const error = new Error("Sequence has no trigger node");
    timer.fail(error);
    throw error;
  }

  const sequence = await prisma.sequence.findUnique({ where: { id: sequenceId } });
  const validation = validateSequenceDefinition({
    flowData: sequence?.flowData as { nodes?: unknown; edges?: unknown },
  });
  if (!validation.isValid) {
    const error = new Error(
      `Sequence is not activation-ready: ${validation.errors
        .slice(0, 3)
        .map((issue) => issue.message)
        .join(" ")}`
    );
    timer.fail(error, {
      validationErrors: validation.errors.map((issue) => issue.message),
    });
    throw error;
  }

  const flowData = sequence!.flowData as any;
  const edges = flowData.edges || [];
  const firstEdge = edges.find((e: any) => e.source === startNode.nodeId);

  if (!firstEdge?.target) {
    const error = new Error("Trigger node is missing its first connected step.");
    timer.fail(error);
    throw error;
  }

  await executeSequenceNode({
    workspaceId,
    enrollmentId,
    nodeId: firstEdge.target,
  });
  timer.success({
    startNodeId: startNode.nodeId,
    nextNodeId: firstEdge.target,
  });
}

// ─── SEQUENCE NODE EXECUTOR ──────────────────────────────────
export async function executeSequenceNode(data: {
  workspaceId: string;
  enrollmentId: string;
  nodeId: string;
}) {
  const { workspaceId, enrollmentId, nodeId } = data;
  const timer = logger.startTimer("executeSequenceNode", {
    workspaceId,
    enrollmentId,
    nodeId,
  });

  const enrollment = await prisma.sequenceEnrollment.findUnique({
    where: { id: enrollmentId },
    include: { lead: true },
  });
  if (!enrollment || enrollment.status !== "ACTIVE") {
    timer.success({
      skipped: true,
      reason: !enrollment ? "missing_enrollment" : "inactive_enrollment",
    });
    return;
  }

  const node = await prisma.sequenceNode.findFirst({
    where: { sequenceId: enrollment.sequenceId, nodeId },
  });
  if (!node) {
    const error = new Error("Node not found");
    timer.fail(error, { sequenceId: enrollment.sequenceId });
    throw error;
  }

  const sequence = await prisma.sequence.findUnique({
    where: { id: enrollment.sequenceId },
  });

  // Update current node position
  await prisma.sequenceEnrollment.update({
    where: { id: enrollmentId },
    data: { currentNodeId: nodeId },
  });
  const lead = enrollment.lead;
  await touchLeadAutomationState({
    workspaceId,
    leadId: lead.id,
    status: node.type === "AI_CALL" ? "WAITING_FOR_CALL_RESULT" : "ACTIVE",
    patch: {
      activeSequenceId: enrollment.sequenceId,
      activeEnrollmentId: enrollmentId,
      currentStepKey: nodeId,
    },
  });

  const config = (node.config || {}) as Record<string, any>;
  const flowData = sequence!.flowData as any;
  let shouldAdvance = false;
  logger.info("executeSequenceNode.loaded", {
    workspaceId,
    enrollmentId,
    leadId: lead.id,
    sequenceId: enrollment.sequenceId,
    nodeId,
    nodeType: node.type,
    leadStatus: lead.status,
  });

  // Skip follow-up nodes if lead is already qualified/booked/converted
  const skipStatuses = ["QUALIFIED", "BOOKED", "CONVERTED"];
  if (skipStatuses.includes(lead.status) && ["SEND_MESSAGE", "SCHEDULED_MESSAGE", "WAIT"].includes(node.type)) {
    // Complete the enrollment — no need to follow up with qualified leads
    await prisma.sequenceEnrollment.update({
      where: { id: enrollmentId },
      data: {
        status: "COMPLETED",
        completedAt: new Date(),
        metadata: {
          ...(enrollment.metadata as any || {}),
          skipReason: `lead_already_${lead.status.toLowerCase()}`,
        },
      },
    });
    timer.success({
      skipped: true,
      reason: `lead_already_${lead.status.toLowerCase()}`,
      nodeType: node.type,
    });
    return;
  }

  const markSequenceFailure = async (
    reason: string,
    handoffReason: "LOW_CONFIDENCE" | "TEMPLATE_NOT_APPROVED" | null = "LOW_CONFIDENCE"
  ) => {
    logger.warn("executeSequenceNode.markSequenceFailure", {
      workspaceId,
      enrollmentId,
      leadId: lead.id,
      nodeId,
      nodeType: node.type,
      reason,
      handoffReason,
    });
    await prisma.sequenceEnrollment.update({
      where: { id: enrollmentId },
      data: {
        metadata: {
          ...(enrollment.metadata as any || {}),
          lastError: reason,
          lastErrorAt: new Date().toISOString(),
          failedNodeId: nodeId,
        },
      },
    });

    await touchLeadAutomationState({
      workspaceId,
      leadId: lead.id,
      status: handoffReason ? "HANDOFF_REQUIRED" : "ACTIVE",
      patch: {
        handoffReason,
        replyRequired: false,
      },
    });
  };

  switch (node.type) {
    case "WAIT": {
      // Schedule the next node execution after the wait period
      const waitDays = config.days || 0;
      const waitHours = config.hours || 0;
      const waitMinutes = config.minutes || 0;
      const totalMs = (waitDays * 86400000) + (waitHours * 3600000) + (waitMinutes * 60000);
      const executeAt = new Date(Date.now() + (totalMs || 3600000)); // default 1h if all zero

      // Store scheduled execution in enrollment metadata
      await prisma.sequenceEnrollment.update({
        where: { id: enrollmentId },
        data: {
          metadata: {
            scheduledNodeId: null as any, // will be set below
            executeAt: executeAt.toISOString(),
            waitNodeId: nodeId,
          },
        },
      });

      // Find next node after wait
      const edges = flowData.edges || [];
      const nextEdge = edges.find((e: any) => e.source === nodeId);
      if (!nextEdge?.target) {
        await markSequenceFailure(
          "This wait step is missing its next connected node.",
          "LOW_CONFIDENCE"
        );
        return;
      }

      await prisma.sequenceEnrollment.update({
        where: { id: enrollmentId },
        data: {
          metadata: {
            scheduledNodeId: nextEdge.target,
            executeAt: executeAt.toISOString(),
            waitNodeId: nodeId,
          },
        },
      });
      // The sequence-processor cron API route will pick this up
      timer.success({
        nodeType: node.type,
        scheduledFor: executeAt,
        nextNodeId: nextEdge.target,
      });
      return;
    }

    case "SEND_MESSAGE": {
      const waConfig = await prisma.whatsAppConfig.findUnique({
        where: { workspaceId },
      });
      if (!waConfig) {
        await markSequenceFailure(
          "WhatsApp is not configured for this workspace, so this sequence cannot send messages.",
          "LOW_CONFIDENCE"
        );
        return;
      }

      const client = createWhatsAppClient(waConfig.accessToken, waConfig.phoneNumberId);
      const aiConfig = await prisma.aIConfig.findUnique({ where: { workspaceId } });
      const workspace = await prisma.workspace.findUnique({
        where: { id: workspaceId },
        select: { name: true, metadata: true },
      });
      const architecture = getWorkspaceAgentArchitecture(workspace?.metadata);
      const runtimeAiConfig = aiConfig
        ? await resolveChatConfig(workspaceId, aiConfig).catch(() => null)
        : null;

      if (!architecture.whatsappFollowUp.enabled) {
        await markSequenceFailure(
          "WhatsApp follow-up is disabled in the current workspace settings.",
          architecture.whatsappFollowUp.allowHumanHandoff
            ? "LOW_CONFIDENCE"
            : null
        );
        return;
      }

      // Check 24-hour window
      const within24h = await isWithin24HourWindow(workspaceId, lead.id);
      if (
        !within24h &&
        !architecture.whatsappFollowUp.allowTemplateSendOutside24h
      ) {
        await markSequenceFailure(
          "This step needs an approved WhatsApp template because the lead is outside the 24-hour window.",
          architecture.whatsappFollowUp.allowHumanHandoff
            ? "TEMPLATE_NOT_APPROVED"
            : null
        );
        return;
      }

      // If a templateId is configured on this node, use template-based sending
      if (config.templateId) {
        const template = await prisma.whatsAppTemplate.findUnique({
          where: { id: config.templateId },
        });

        if (!template) {
          await markSequenceFailure(
            "The selected WhatsApp template no longer exists.",
            "TEMPLATE_NOT_APPROVED"
          );
          return;
        }

        // Generate AI-powered variable values
        let variableValues: Record<string, string> = {};

        if (
          runtimeAiConfig?.apiKey &&
          architecture.whatsappFollowUp.allowTemplateVariableGeneration
        ) {
          try {
            const unifiedCtx = await buildUnifiedContext(workspaceId, lead.id);
            const allNodes = await prisma.sequenceNode.findMany({
              where: { sequenceId: enrollment.sequenceId },
            });
            const sendNodes = allNodes.filter((n) => n.type === "SEND_MESSAGE");
            const currentIndex = sendNodes.findIndex((n) => n.nodeId === nodeId);
            const lastMsg = await prisma.message.findFirst({
              where: { conversation: { leadId: lead.id, workspaceId }, role: "ASSISTANT" },
              orderBy: { createdAt: "desc" },
            });
            const daysSinceLastContact = lastMsg
              ? Math.floor((Date.now() - lastMsg.createdAt.getTime()) / 86400000)
              : 0;

            variableValues = await generateTemplateVariables(
              runtimeAiConfig.provider as LLMProvider,
              runtimeAiConfig.apiKey,
              runtimeAiConfig.model,
              {
                bodyText: template.bodyText,
                variables: (template.variables || []) as Array<{ name: string; description: string; example: string }>,
              },
              unifiedCtx,
              { step: currentIndex + 1, totalSteps: sendNodes.length, daysSinceLastContact }
            );
          } catch (e) {
            logger.error("executeSequenceNode.aiVariableGenerationFailed", e, {
              workspaceId,
              enrollmentId,
              leadId: lead.id,
              nodeId,
              templateId: template.id,
              templateName: template.name,
            });
          }
        }

        // Always set first_name from lead data
        variableValues.first_name = lead.name || lead.whatsappName || "there";
        if ("business_name" in variableValues) {
          const ws = await prisma.workspace.findUnique({ where: { id: workspaceId }, select: { name: true } });
          variableValues.business_name = ws?.name || variableValues.business_name;
        }

        const result = await sendTemplateMessage({
          workspaceId,
          leadId: lead.id,
          templateId: template.id,
          variableOverrides: variableValues,
        });

        if (result.success && result.sentText) {
          const conversation = await prisma.conversation.findFirst({
            where: { leadId: lead.id, workspaceId },
            orderBy: { updatedAt: "desc" },
          });
          await createOutboundMessageRecord({
            workspaceId,
            leadId: lead.id,
            conversationId: conversation?.id,
            externalMessageId: result.messageId,
            templateId: template.id,
            templateName: template.name,
            sendMode: within24h ? "template_as_free_text" : "template",
            content: result.sentText,
            variableData: variableValues,
          });
          if (conversation) {
            await prisma.message.create({
              data: {
                conversationId: conversation.id,
                role: "ASSISTANT",
                content: result.sentText,
                whatsappMsgId: result.messageId,
                metadata: {
                  source: "sequence",
                  nodeId,
                  templateId: template.id,
                  templateName: template.name,
                  within24hWindow: within24h,
                  sentVia: within24h ? "free_text" : "template",
                },
              },
            });
          }
          await touchLeadAutomationState({
            workspaceId,
            leadId: lead.id,
            status: "WAITING_FOR_REPLY",
            patch: {
              lastOutboundAt: new Date(),
              replyRequired: true,
            },
          });
          shouldAdvance = true;
          logger.info("executeSequenceNode.templateSent", {
            workspaceId,
            enrollmentId,
            leadId: lead.id,
            nodeId,
            templateId: template.id,
            templateName: template.name,
          });
        } else {
          logger.error("executeSequenceNode.templateSendFailed", undefined, {
            workspaceId,
            enrollmentId,
            leadId: lead.id,
            nodeId,
            templateId: template.id,
            templateName: template.name,
            errorMessage: result.error || null,
          });
          await markSequenceFailure(
            result.error || "The WhatsApp template could not be sent.",
            "TEMPLATE_NOT_APPROVED"
          );
        }
        break;
      }

      // Fallback: No template configured — use AI-generated free text or static message
      // This only works within the 24h window
      if (
        !within24h &&
        architecture.orchestration.requireApprovedTemplateOutside24h
      ) {
        logger.warn("executeSequenceNode.freeTextBlockedOutside24h", {
          workspaceId,
          enrollmentId,
          leadId: lead.id,
          nodeId,
        });
        await markSequenceFailure(
          "Cannot send a free-text follow-up outside the 24-hour WhatsApp window without an approved template.",
          "TEMPLATE_NOT_APPROVED"
        );
        return;
      }

      let message: string;
      let assetId: string | null = null;

      if (runtimeAiConfig?.apiKey && architecture.whatsappFollowUp.allowAiGeneratedFreeText) {
        try {
          const unifiedCtx = await buildUnifiedContext(workspaceId, lead.id);

          const allNodes = await prisma.sequenceNode.findMany({
            where: { sequenceId: enrollment.sequenceId },
          });
          const sendNodes = allNodes.filter((n) => n.type === "SEND_MESSAGE");
          const currentIndex = sendNodes.findIndex((n) => n.nodeId === nodeId);

          const lastMsg = await prisma.message.findFirst({
            where: { conversation: { leadId: lead.id, workspaceId }, role: "ASSISTANT" },
            orderBy: { createdAt: "desc" },
          });
          const daysSinceLastContact = lastMsg
            ? Math.floor((Date.now() - lastMsg.createdAt.getTime()) / 86400000)
            : 0;

          const followUp = await generateFollowUp(
            runtimeAiConfig.provider as LLMProvider,
            runtimeAiConfig.apiKey,
            runtimeAiConfig.model,
            unifiedCtx,
            {
              step: currentIndex + 1,
              totalSteps: sendNodes.length,
              daysSinceLastContact,
            },
            workspace
                ? composeChannelSystemPrompt({
                    channel: "WHATSAPP_FOLLOW_UP",
                    basePrompt:
                    aiConfig?.followUpPrompt || DEFAULT_FOLLOW_UP_PROMPT,
                    workspaceName: workspace.name,
                    businessProfile: getWorkspaceBusinessProfile(
                      workspace.metadata
                  ),
                  agentArchitecture: architecture,
                })
              : aiConfig?.followUpPrompt || DEFAULT_FOLLOW_UP_PROMPT
          );
          message = followUp.message;
          assetId = followUp.assetId || null;
        } catch (e) {
          logger.error("executeSequenceNode.aiFollowUpGenerationFailed", e, {
            workspaceId,
            enrollmentId,
            leadId: lead.id,
            nodeId,
          });
          message = config.message || "";
          message = message
            .replace("{{name}}", lead.name || lead.whatsappName || "there")
            .replace("{{company}}", lead.company || "your company");
        }
      } else {
        message = config.message || "";
        message = message
          .replace("{{name}}", lead.name || lead.whatsappName || "there")
          .replace("{{company}}", lead.company || "your company");
      }

      if (!message.trim()) {
        await markSequenceFailure(
          "The follow-up message is empty, so the sequence stopped instead of sending a blank message.",
          architecture.whatsappFollowUp.allowHumanHandoff
            ? "LOW_CONFIDENCE"
            : null
        );
        return;
      }

      const conversation = await prisma.conversation.findFirst({
        where: { leadId: lead.id, workspaceId },
        orderBy: { updatedAt: "desc" },
      });
      if (assetId && architecture.whatsappFollowUp.allowAssetSelection) {
        await sendBusinessAssetMessage({
          workspaceId,
          leadId: lead.id,
          conversationId: conversation?.id,
          assetId,
          to: lead.whatsappPhone,
          client,
          caption: message,
          sendMode: "sequence_asset",
        });
      } else {
        const msgId = await client.sendTextMessage(lead.whatsappPhone, message);
        await createOutboundMessageRecord({
          workspaceId,
          leadId: lead.id,
          conversationId: conversation?.id,
          externalMessageId: msgId,
          sendMode: "sequence_free_text",
          content: message,
        });

        if (conversation) {
          await prisma.message.create({
            data: {
              conversationId: conversation.id,
              role: "ASSISTANT",
              content: message,
              whatsappMsgId: msgId,
              metadata: {
                source: "sequence",
                nodeId,
                within24hWindow: true,
                sentVia: "free_text",
              },
            },
          });
        }
      }
      await touchLeadAutomationState({
        workspaceId,
        leadId: lead.id,
        status: "WAITING_FOR_REPLY",
        patch: {
          lastOutboundAt: new Date(),
          replyRequired: true,
        },
      });
      shouldAdvance = true;
      logger.info("executeSequenceNode.messageSent", {
        workspaceId,
        enrollmentId,
        leadId: lead.id,
        nodeId,
        usedAsset:
          Boolean(assetId) && architecture.whatsappFollowUp.allowAssetSelection,
      });
      break;
    }

    case "AI_CALL": {
      await triggerAICall({
        workspaceId,
        leadId: lead.id,
        enrollmentId,
      });
      await prisma.sequenceEnrollment.update({
        where: { id: enrollmentId },
        data: {
          status: "COMPLETED",
          completedAt: new Date(),
          metadata: {
            ...(enrollment.metadata as any || {}),
            completedByNodeId: nodeId,
            completionReason: "ai_call_triggered",
          },
        },
      });
      timer.success({
        nodeType: node.type,
        action: "ai_call_triggered",
      });
      return;
    }

    case "SCHEDULED_MESSAGE": {
      // Calculate exact target time: enrollment start + days offset, at specific time
      const delayDays = config.days || 0;
      const targetTime = config.time || "11:00";
      const [targetHour, targetMinute] = targetTime.split(":").map(Number);

      // Base date: enrollment started + delay days
      const baseDate = new Date(enrollment.startedAt);
      baseDate.setDate(baseDate.getDate() + delayDays);
      baseDate.setHours(targetHour, targetMinute, 0, 0);

      // If the target time already passed, schedule for the next day
      const executeAt = baseDate.getTime() > Date.now()
        ? baseDate
        : new Date(baseDate.getTime() + 86400000);

      // Store scheduled execution (include templateId if configured)
      const schedEdges = flowData.edges || [];
      const schedNextEdge = schedEdges.find((e: any) => e.source === nodeId);

      if (!schedNextEdge?.target) {
        await markSequenceFailure(
          "This scheduled message step is missing its next connected node.",
          "LOW_CONFIDENCE"
        );
        return;
      }

      await prisma.sequenceEnrollment.update({
        where: { id: enrollmentId },
        data: {
          metadata: {
            scheduledNodeId: schedNextEdge.target,
            executeAt: executeAt.toISOString(),
            waitNodeId: nodeId,
            scheduledMessage: config.message || "",
            ...(config.templateId ? {
              scheduledTemplateId: config.templateId,
              scheduledTemplateName: config.templateName || null,
            } : {}),
          },
        },
      });
      // The cron processor will pick this up, check if lead is qualified, and send
      timer.success({
        nodeType: node.type,
        scheduledFor: executeAt,
        nextNodeId: schedNextEdge.target,
        hasTemplate: Boolean(config.templateId),
      });
      return;
    }

    case "END": {
      await prisma.sequenceEnrollment.update({
        where: { id: enrollmentId },
        data: { status: "COMPLETED", completedAt: new Date() },
      });
      timer.success({
        nodeType: node.type,
        action: "sequence_completed",
      });
      return;
    }
  }

  // Find next node (END, WAIT, and SCHEDULED_MESSAGE are terminal — other nodes follow the first edge)
  if (!shouldAdvance) {
    timer.success({
      nodeType: node.type,
      shouldAdvance: false,
    });
    return;
  }

  const terminalTypes = ["END", "WAIT", "SCHEDULED_MESSAGE"];
  if (!terminalTypes.includes(node.type)) {
    const edges = flowData.edges || [];
    const nextEdge = edges.find((e: any) => e.source === nodeId);

    if (nextEdge) {
      await executeSequenceNode({ workspaceId, enrollmentId, nodeId: nextEdge.target });
      timer.success({
        nodeType: node.type,
        nextNodeId: nextEdge.target,
      });
    } else {
      await prisma.sequenceEnrollment.update({
        where: { id: enrollmentId },
        data: { status: "COMPLETED", completedAt: new Date() },
      });
      timer.success({
        nodeType: node.type,
        action: "sequence_completed_no_next_edge",
      });
    }
  }
}

// ─── TRIGGER VAPI AI CALL (ENRICHED CONTEXT) ────────────────
export async function triggerAICall(data: {
  workspaceId: string;
  leadId: string;
  enrollmentId?: string;
}) {
  const { workspaceId, leadId } = data;
  const timer = logger.startTimer("triggerAICall", {
    workspaceId,
    leadId,
    enrollmentId: data.enrollmentId || null,
  });

  const [workspace, vapiConfig, lead] = await Promise.all([
    prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: { id: true, name: true, metadata: true },
    }),
    prisma.vapiConfig.findUnique({ where: { workspaceId } }),
    prisma.lead.findUnique({ where: { id: leadId } }),
  ]);

  if (!workspace) {
    const error = new Error("Workspace not found");
    timer.fail(error);
    throw error;
  }
  if (!lead) {
    const error = new Error("Lead not found");
    timer.fail(error);
    throw error;
  }
  const architecture = getWorkspaceAgentArchitecture(workspace.metadata);
  if (!vapiConfig?.isActive) {
    const error = new Error("No active Vapi voice configuration found");
    timer.fail(error);
    throw error;
  }
  if (!architecture.vapiVoice.enabled) {
    const error = new Error(
      "Vapi voice layer is disabled in the agent architecture."
    );
    timer.fail(error);
    throw error;
  }

  const vapiManagementMode = getWorkspaceVapiManagementMode(workspace.metadata);
  if (!vapiConfig.phoneNumberId) {
    const error = new Error("Vapi phone number is not configured");
    timer.fail(error);
    throw error;
  }
  logger.info("triggerAICall.configurationLoaded", {
    workspaceId,
    leadId,
    enrollmentId: data.enrollmentId || null,
    vapiManagementMode,
    hasAssistantId: Boolean(vapiConfig.assistantId),
    phoneNumberId: vapiConfig.phoneNumberId,
  });

  let assistantId = vapiConfig.assistantId || "";
  if (!assistantId) {
    if (vapiManagementMode === "managed_in_vapi") {
      const error = new Error(
        "Vapi manual mode is enabled, so a saved Assistant ID is required."
      );
      timer.fail(error);
      throw error;
    }

    const provisioned = await provisionWorkspaceVapiAssistant({
      workspaceId,
      workspaceName: workspace.name,
      config: vapiConfig,
      appBaseUrl: getAppBaseUrl(),
      serverSecret: process.env.VAPI_SERVER_SECRET,
    });

    assistantId = provisioned.assistantId;

    await prisma.vapiConfig.update({
      where: { workspaceId },
      data: {
        assistantId,
        assistantLastSyncedAt: new Date(),
        assistantSyncError: null,
      },
    });
    logger.info("triggerAICall.assistantProvisioned", {
      workspaceId,
      leadId,
      assistantId,
    });
  }

  const unifiedCtx = await buildUnifiedContext(workspaceId, leadId);
  const assistantOverrides = await buildOutboundAssistantOverrides({
    workspaceId,
    workspaceName: workspace.name,
    lead,
    unifiedContext: unifiedCtx,
  });
  logger.info("triggerAICall.assistantOverridesBuilt", {
    workspaceId,
    leadId,
    hasKnowledgeContext: Boolean(unifiedCtx.knowledgeContext),
    hasCallContext: Boolean(unifiedCtx.callContext),
    chatHistoryCount: unifiedCtx.chatHistory.length,
  });

  const call = await createVapiCall({
    apiKey: vapiConfig.apiKey,
    phoneNumberId: vapiConfig.phoneNumberId,
    customerNumber: lead.whatsappPhone,
    customerName: lead.name || lead.whatsappName || undefined,
    assistantId,
    assistantOverrides,
    name: `${workspace.name} follow-up for ${lead.name || lead.whatsappName || lead.whatsappPhone}`,
    metadata: {
      workspaceId,
      leadId,
      enrollmentId: data.enrollmentId || "",
      provider: "VAPI",
    },
  });

  const callLog = await prisma.callLog.create({
    data: {
      leadId,
      providerCallId: call.id,
      provider: "VAPI",
      status: "INITIATED",
      metadata: {
        assistantId,
        phoneNumberId: vapiConfig.phoneNumberId,
        assistantOverrides,
        context: {
          leadProfile: unifiedCtx.leadProfile,
          callContext: unifiedCtx.callContext,
          knowledgeContext: unifiedCtx.knowledgeContext,
        },
      },
    },
  });

  await recordLeadTimelineEvent({
    workspaceId,
    leadId,
    type: "CALL_INITIATED",
    source: "VAPI",
    summary: "AI follow-up call initiated through Vapi.",
    callLogId: callLog.id,
    occurredAt: callLog.createdAt,
    details: {
      providerCallId: call.id,
      enrollmentId: data.enrollmentId || null,
      assistantId,
    },
  });
  await touchLeadAutomationState({
    workspaceId,
    leadId,
    status: "WAITING_FOR_CALL_RESULT",
    patch: {
      lastOutboundAt: new Date(),
      replyRequired: false,
    },
  });

  await refreshLeadMemory({
    workspaceId,
    leadId,
    mode: "light",
  });

  timer.success({
    callId: call.id,
    callLogId: callLog.id,
    assistantId,
  });
  return call;
}

// ─── PROCESS KNOWLEDGE BASE DOCUMENT ──────────────────────────
export async function processKnowledgeDocument(data: {
  documentId: string;
  workspaceId: string;
  fileBuffer?: Buffer;
  requestId?: string;
}) {
  const timer = logger.startTimer("processKnowledgeDocument", {
    requestId: data.requestId,
    workspaceId: data.workspaceId,
    documentId: data.documentId,
    hasInlineFileBuffer: Boolean(data.fileBuffer),
    inlineFileBufferBytes: data.fileBuffer?.byteLength || 0,
  });
  try {
    const doc = await prisma.knowledgeDocument.findUnique({
      where: { id: data.documentId },
      include: { knowledgeBase: true },
    });
    if (!doc) throw new Error("Document not found");
    logger.info("processKnowledgeDocument.documentLoaded", {
      requestId: data.requestId,
      workspaceId: data.workspaceId,
      documentId: data.documentId,
      sourceType: doc.sourceType,
      fileName: doc.fileName,
      fileSize: doc.fileSize,
      mimeType: doc.mimeType,
      hasFileUrl: Boolean(doc.fileUrl),
      hasInlineContent: Boolean(doc.content),
      currentStatus: doc.status,
    });

    const aiConfig = await prisma.aIConfig.findUnique({
      where: { workspaceId: data.workspaceId },
      select: {
        provider: true,
        apiKey: true,
        embeddingProvider: true,
        embeddingApiKey: true,
        embeddingModel: true,
      },
    });

    const embeddingConfig = await resolveEmbeddingConfig(data.workspaceId, aiConfig);
    logger.info("processKnowledgeDocument.embeddingConfigResolved", {
      requestId: data.requestId,
      workspaceId: data.workspaceId,
      documentId: data.documentId,
      embeddingProvider: embeddingConfig.provider,
      embeddingModel: embeddingConfig.model,
    });
    const processOptions = {
      title: doc.title,
      label: doc.label,
      guide: doc.guide,
      sourceType: doc.sourceType,
      fileName: doc.fileName,
      mimeType: doc.mimeType,
    };

    if (doc.sourceType === "TEXT" && doc.content) {
      logger.info("processKnowledgeDocument.textProcessingStart", {
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        contentLength: doc.content.length,
      });
      await processTextDocument(doc.id, doc.content, embeddingConfig, processOptions);
      timer.success({
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        sourceType: doc.sourceType,
      });
      return;
    }

    if (doc.sourceType === "PDF" && doc.content && !data.fileBuffer && !doc.fileUrl) {
      logger.info("processKnowledgeDocument.pdfTextFallbackStart", {
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        sourceType: doc.sourceType,
        contentLength: doc.content.length,
        fileName: doc.fileName || null,
        mimeType: doc.mimeType || null,
      });
      await processTextDocument(doc.id, doc.content, embeddingConfig, {
        ...processOptions,
        sourceType: "PDF",
      });
      timer.success({
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        sourceType: doc.sourceType,
        fallbackMode: "inline_pdf_text",
      });
      return;
    }

    if (doc.sourceType === "PDF" && (data.fileBuffer || doc.fileUrl)) {
      const buffer =
        data.fileBuffer ||
        (doc.fileUrl ? await readKnowledgeBaseFile(doc.fileUrl) : null);
      if (!buffer) {
        throw new Error("PDF file data is missing for processing.");
      }
      logger.info("processKnowledgeDocument.pdfProcessingStart", {
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        sourceType: doc.sourceType,
        bufferSource: data.fileBuffer ? "inline" : "storage",
        bufferBytes: buffer.byteLength,
        fileUrl: data.fileBuffer ? null : doc.fileUrl || null,
      });
      await processPDFDocument(doc.id, buffer, embeddingConfig, processOptions);
      timer.success({
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        sourceType: doc.sourceType,
      });
      return;
    }

    if (doc.sourceType === "CSV" && (data.fileBuffer || doc.fileUrl)) {
      const buffer =
        data.fileBuffer ||
        (doc.fileUrl ? await readKnowledgeBaseFile(doc.fileUrl) : null);
      if (!buffer) {
        throw new Error("CSV file data is missing for processing.");
      }
      logger.info("processKnowledgeDocument.csvProcessingStart", {
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        sourceType: doc.sourceType,
        bufferSource: data.fileBuffer ? "inline" : "storage",
        bufferBytes: buffer.byteLength,
        fileUrl: data.fileBuffer ? null : doc.fileUrl || null,
      });
      await processCSVDocument(doc.id, buffer, embeddingConfig, processOptions);
      timer.success({
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        sourceType: doc.sourceType,
      });
      return;
    }

    if (doc.sourceType === "TXT" && (data.fileBuffer || doc.fileUrl)) {
      const buffer =
        data.fileBuffer ||
        (doc.fileUrl ? await readKnowledgeBaseFile(doc.fileUrl) : null);
      if (!buffer) {
        throw new Error("TXT file data is missing for processing.");
      }
      logger.info("processKnowledgeDocument.txtProcessingStart", {
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        sourceType: doc.sourceType,
        bufferSource: data.fileBuffer ? "inline" : "storage",
        bufferBytes: buffer.byteLength,
        fileUrl: data.fileBuffer ? null : doc.fileUrl || null,
      });
      await processTXTDocument(doc.id, buffer, embeddingConfig, processOptions);
      timer.success({
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        sourceType: doc.sourceType,
      });
      return;
    }

    throw new Error("Document content is missing or unsupported for processing.");
  } catch (error) {
    await prisma.knowledgeDocument.updateMany({
      where: { id: data.documentId },
      data: { status: "FAILED" },
    });
    logger.error("processKnowledgeDocument.failed", error, {
      requestId: data.requestId,
      workspaceId: data.workspaceId,
      documentId: data.documentId,
    });
    timer.fail(error, {
      requestId: data.requestId,
      workspaceId: data.workspaceId,
      documentId: data.documentId,
    });
    throw error;
  }
}

// ─── CRM SYNC ─────────────────────────────────────────────────
export async function syncLeadToCrm(data: {
  workspaceId: string;
  leadId: string;
  trigger: string;
}) {
  const { workspaceId, leadId, trigger } = data;
  const timer = logger.startTimer("syncLeadToCrm", {
    workspaceId,
    leadId,
    trigger,
  });

  const [crmConfig, lead] = await Promise.all([
    prisma.crmConfig.findUnique({ where: { workspaceId } }),
    prisma.lead.findUnique({ where: { id: leadId } }),
  ]);

  if (!crmConfig?.isActive) {
    timer.success({ skipped: true, reason: "crm_inactive" });
    return;
  }
  if (!lead) {
    const error = new Error("Lead not found");
    timer.fail(error);
    throw error;
  }

  if (trigger === "qualified" && !crmConfig.syncOnQualify) {
    timer.success({ skipped: true, reason: "sync_on_qualify_disabled" });
    return;
  }
  if (trigger === "booked" && !crmConfig.syncOnBooked) {
    timer.success({ skipped: true, reason: "sync_on_booked_disabled" });
    return;
  }
  if (trigger === "qualified" && lead.score < crmConfig.minScoreToSync) {
    timer.success({
      skipped: true,
      reason: "score_below_threshold",
      score: lead.score,
      minScoreToSync: crmConfig.minScoreToSync,
    });
    return;
  }

  // Check existing sync
  const existingSync = await prisma.crmSyncLog.findFirst({
    where: { leadId, workspaceId, status: "SUCCESS", action: "CREATE_LEAD" },
    orderBy: { createdAt: "desc" },
  });

  const client = createCrmClient({
    provider: crmConfig.provider as CrmProvider,
    apiKey: crmConfig.apiKey,
    instanceUrl: crmConfig.instanceUrl || undefined,
    accessToken: crmConfig.accessToken || undefined,
  });

  const leadData: CrmLeadData = {
    name: lead.name || lead.whatsappName || undefined,
    email: lead.email || undefined,
    phone: lead.whatsappPhone,
    company: lead.company || undefined,
    score: lead.score,
    status: lead.status,
    tags: lead.tags || [],
    metadata: (lead.metadata || {}) as Record<string, unknown>,
    source: "LeadFlow AI",
  };

  const fieldMapping = crmConfig.fieldMapping as Record<string, string> | null;
  let result;
  let action: "CREATE_LEAD" | "UPDATE_LEAD";

  if (existingSync?.crmRecordId) {
    action = "UPDATE_LEAD";
    result = await client.updateLead(existingSync.crmRecordId, leadData, fieldMapping || undefined);
  } else {
    action = "CREATE_LEAD";
    result = await client.createLead(leadData, fieldMapping || undefined);
  }

  await prisma.crmSyncLog.create({
    data: {
      workspaceId,
      leadId,
      provider: crmConfig.provider,
      crmRecordId: result.crmRecordId,
      action,
      status: result.success ? "SUCCESS" : "FAILED",
      payload: leadData as any,
      response: result.rawResponse as any,
      errorMessage: result.error,
    },
  });

  if (!result.success) {
    const error = new Error(`CRM sync failed: ${result.error}`);
    timer.fail(error, {
      action,
      provider: crmConfig.provider,
    });
    throw error;
  }

  timer.success({
    action,
    provider: crmConfig.provider,
    crmRecordId: result.crmRecordId,
  });
  return { action, crmRecordId: result.crmRecordId };
}

// ─── CANCEL ACTIVE SEQUENCES ON LEAD REPLY ────────────────────
export async function cancelSequencesOnReply(workspaceId: string, leadId: string) {
  const timer = logger.startTimer("cancelSequencesOnReply", {
    workspaceId,
    leadId,
  });
  const cancelledAt = new Date();
  const result = await prisma.sequenceEnrollment.updateMany({
    where: { leadId, status: "ACTIVE" },
    data: {
      status: "CANCELLED",
      completedAt: cancelledAt,
    },
  });

  await touchLeadAutomationState({
    workspaceId,
    leadId,
    status: "ACTIVE",
    patch: {
      activeSequenceId: null,
      activeEnrollmentId: null,
      currentStepKey: null,
      replyRequired: false,
    },
  });

  timer.success({
    cancelledCount: result.count,
  });
  return result.count;
}
