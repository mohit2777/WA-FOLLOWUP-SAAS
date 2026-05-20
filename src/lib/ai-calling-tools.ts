import { NextRequest, NextResponse } from "next/server";

import { resolveEmbeddingConfig } from "@/lib/ai/embeddings";
import { formatKnowledgeMatches, searchKnowledgeBaseDetailed } from "@/lib/ai/rag";
import { touchLeadAutomationState } from "@/lib/automation/jobs";
import { recordLeadTimelineEvent, refreshLeadMemory } from "@/lib/automation/memory";
import {
  formatLeadInteractionMemoryForPrompt,
  getLeadInteractionMemory,
} from "@/lib/lead-interaction-memory";
import { prisma } from "@/lib/db";
import { bookLeadUsingCalendar } from "@/lib/services/booking";
import {
  cancelDeterministicRoutingJobsForLead,
  evaluateAndApplyLeadRouting,
} from "@/lib/services/lead-routing";
import {
  normalizeAICallingProvider,
  verifyAICallingToolRequest,
  type AICallingProvider,
} from "@/lib/ai-calling";
import { RATE_LIMITS } from "@/lib/rate-limit";
import { enforceRateLimit } from "@/lib/request-security";
import { assertLeadBelongsToWorkspace } from "@/lib/voice-tool-security";
import { getWorkspaceAgentArchitecture } from "@/lib/workspace-profile";

type ToolName =
  | "interaction-memory"
  | "rag"
  | "book"
  | "handoff"
  | "lead-status"
  | "finalize-call";

const MEMORY_FETCH_LIMITS = {
  recentMessageLimit: 28,
  oldestMessageLimit: 4,
  outboundLimit: 6,
  callLimit: 3,
  bookingLimit: 3,
  timelineLimit: 6,
};

const MEMORY_FORMAT_LIMITS = {
  recentMessageLimit: 10,
  oldestMessageLimit: 4,
};

const ALLOWED_LEAD_STATUSES = new Set([
  "NEW",
  "QUALIFYING",
  "QUALIFIED",
  "INTERESTED",
  "NOT_INTERESTED",
  "BOOKED",
  "CONVERTED",
  "LOST",
]);

export async function handleAICallingToolRequest(
  req: NextRequest,
  toolName: ToolName
) {
  const rateLimitResponse = await enforceRateLimit(
    req,
    `ai-calling-tool:${toolName}`,
    RATE_LIMITS.webhook
  );
  if (rateLimitResponse) return rateLimitResponse;

  const body = await req.json();

  if (!verifyAICallingToolRequest(getAuthHeader(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    return NextResponse.json(await executeAICallingToolRequestBody(toolName, body));
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Tool execution failed",
      },
      { status: 400 }
    );
  }
}

export async function executeAICallingToolRequestBody(
  toolName: ToolName,
  body: unknown
) {
  switch (toolName) {
    case "interaction-memory":
      return lookupInteractionMemory(body);
    case "rag":
      return lookupKnowledgeBase(body);
    case "book":
      return bookCustomerAppointment(body);
    case "handoff":
      return requestHumanHandoff(body);
    case "lead-status":
      return updateLeadStatus(body);
    case "finalize-call":
      return finalizeAiCallOutcome(body);
    default:
      throw new Error("Unsupported tool");
  }
}

async function lookupInteractionMemory(body: unknown) {
  const context = await readVerifiedToolContext(body);
  const query =
    readStringField(body, "query") || "Retrieve prior interaction memory for this lead.";
  const memory = await getLeadInteractionMemory({
    workspaceId: context.workspaceId,
    leadId: context.leadId,
    ...MEMORY_FETCH_LIMITS,
  });

  return {
    success: true,
    query,
    context: formatLeadInteractionMemoryForPrompt(memory, MEMORY_FORMAT_LIMITS),
    totals: memory.totals,
    lastAssistantAction: memory.lastAssistantAction,
    durableMemory: memory.durableMemory,
    latestCall: memory.callLogs[0] || null,
    latestBooking: memory.bookings[0] || null,
  };
}

async function lookupKnowledgeBase(body: unknown) {
  const context = await readVerifiedToolContext(body);
  const query = readStringField(body, "query");
  if (!query) {
    throw new Error("query is required");
  }

  const architecture = await getVoiceArchitecture(context.workspaceId);
  if (!architecture.allowKnowledgeBaseTool) {
    throw new Error("Knowledge lookup tool is disabled for this workspace.");
  }

  const embeddingConfig = await resolveEmbeddingConfig(context.workspaceId);
  const matches = await searchKnowledgeBaseDetailed(
    context.workspaceId,
    query,
    embeddingConfig,
    {
      labels: readStringArrayField(body, "labelHints"),
      topK: normalizeMaxResults(readUnknownField(body, "maxResults")),
    }
  );

  return {
    success: true,
    matches,
    context: formatKnowledgeMatches(matches),
  };
}

async function bookCustomerAppointment(body: unknown) {
  const context = await readVerifiedToolContext(body);
  const architecture = await getVoiceArchitecture(context.workspaceId);
  if (!architecture.allowBookingTool) {
    throw new Error("Booking tool is disabled for this workspace.");
  }

  const bookingResult = await bookLeadUsingCalendar({
    workspaceId: context.workspaceId,
    leadId: context.leadId,
    attendeeName: readStringField(body, "attendeeName") || undefined,
    attendeeEmail: readStringField(body, "attendeeEmail") || undefined,
    preferredDate: readStringField(body, "preferredDate") || undefined,
    preferredTimeWindow: readStringField(body, "preferredTimeWindow") || undefined,
    notes: readStringField(body, "notes") || undefined,
    source: getBookingSource(context.provider),
  });

  return {
    success: bookingResult.success,
    alreadyBooked: bookingResult.alreadyBooked || false,
    booking: bookingResult.booking
      ? {
          id: bookingResult.booking.id,
          startTime: bookingResult.booking.startTime,
          endTime: bookingResult.booking.endTime,
          meetingLink: bookingResult.booking.meetingLink,
        }
      : null,
    message:
      bookingResult.success && bookingResult.booking
        ? `Booked for ${bookingResult.booking.startTime.toISOString()}${
            bookingResult.booking.meetingLink
              ? ` with link ${bookingResult.booking.meetingLink}`
              : ""
          }.`
        : bookingResult.reason || "Booking could not be completed right now.",
  };
}

async function requestHumanHandoff(body: unknown) {
  const context = await readVerifiedToolContext(body);
  const architecture = await getVoiceArchitecture(context.workspaceId);
  if (!architecture.allowHumanHandoffTool) {
    throw new Error("Human handoff tool is disabled for this workspace.");
  }

  const reason = readStringField(body, "reason") || "customer_requested_human";
  const note = readStringField(body, "note") || "";
  const handoffReason = mapHandoffReason(reason);
  const conversation = await prisma.conversation.findFirst({
    where: {
      workspaceId: context.workspaceId,
      leadId: context.leadId,
      channel: "WHATSAPP",
    },
    orderBy: { updatedAt: "desc" },
  });

  if (conversation) {
    await prisma.conversation.update({
      where: { id: conversation.id },
      data: { isAiEnabled: false },
    });
  }

  await touchLeadAutomationState({
    workspaceId: context.workspaceId,
    leadId: context.leadId,
    status: "HANDOFF_REQUIRED",
    patch: {
      handoffReason,
      replyRequired: false,
      lastAiDecision: {
        source: getToolSource(context.provider),
        tool: "requestHumanHandoff",
        reason,
        note: note || null,
      },
    },
  });
  await cancelDeterministicRoutingJobsForLead({
    workspaceId: context.workspaceId,
    leadId: context.leadId,
    reason: "voice_tool_handoff",
  }).catch(() => null);

  await recordLeadTimelineEvent({
    workspaceId: context.workspaceId,
    leadId: context.leadId,
    type: "HANDOFF_CHANGED",
    source: getToolSource(context.provider),
    summary: note
      ? `${getProviderLabel(context.provider)} requested human handoff: ${note}`
      : `${getProviderLabel(context.provider)} requested human handoff (${reason}).`,
    conversationId: conversation?.id || null,
    details: {
      reason,
      handoffReason,
      note: note || null,
      providerCallId: context.providerCallId || null,
    },
  });

  await refreshLeadMemory({
    workspaceId: context.workspaceId,
    leadId: context.leadId,
    mode: "light",
  });

  await evaluateAndApplyLeadRouting({
    workspaceId: context.workspaceId,
    leadId: context.leadId,
    trigger: "HUMAN_HANDOFF",
    reason: "voice_tool_handoff",
  }).catch(() => null);

  return {
    success: true,
    handoffReason,
    conversationId: conversation?.id || null,
    message: "Human handoff requested successfully.",
  };
}

async function updateLeadStatus(body: unknown) {
  const context = await readVerifiedToolContext(body);
  const architecture = await getVoiceArchitecture(context.workspaceId);
  if (!architecture.allowLeadStatusTool) {
    throw new Error("Lead status tool is disabled for this workspace.");
  }

  const requestedStatus = readStringField(body, "status").toUpperCase();
  const note = readStringField(body, "note");
  const confidence = readNumberField(body, "confidence");

  if (!ALLOWED_LEAD_STATUSES.has(requestedStatus)) {
    throw new Error(`Unsupported lead status: ${requestedStatus || "missing"}.`);
  }

  await prisma.lead.update({
    where: { id: context.leadId },
    data: { status: requestedStatus as any },
  });

  await touchLeadAutomationState({
    workspaceId: context.workspaceId,
    leadId: context.leadId,
    status: mapLeadStatusToAutomationStatus(requestedStatus),
    patch: {
      lastAiConfidence: confidence,
      lastAiDecision: {
        source: getToolSource(context.provider),
        tool: "updateLeadStatus",
        status: requestedStatus,
        note: note || null,
        confidence: confidence ?? null,
      },
    },
  });

  await recordLeadTimelineEvent({
    workspaceId: context.workspaceId,
    leadId: context.leadId,
    type: "LEAD_STATUS_UPDATED",
    source: getToolSource(context.provider),
    summary: note
      ? `Lead status updated to ${requestedStatus.toLowerCase()}: ${note}`
      : `Lead status updated to ${requestedStatus.toLowerCase()} from ${getProviderLabel(
          context.provider
        )} tool.`,
    details: {
      status: requestedStatus,
      note: note || null,
      confidence: confidence ?? null,
      providerCallId: context.providerCallId || null,
    },
  });

  await refreshLeadMemory({
    workspaceId: context.workspaceId,
    leadId: context.leadId,
    mode: "light",
  });

  await evaluateAndApplyLeadRouting({
    workspaceId: context.workspaceId,
    leadId: context.leadId,
    trigger: "MANUAL_STATUS_CHANGE",
    reason: "voice_tool_status_update",
  }).catch(() => null);

  return {
    success: true,
    status: requestedStatus,
    message: "Lead status updated successfully.",
  };
}

async function finalizeAiCallOutcome(body: unknown) {
  const context = await readVerifiedToolContext(body);
  const outcome = normalizeOutcome(readStringField(body, "outcome"));
  const summary = readStringField(body, "summary");
  const nextStep = readStringField(body, "nextStep");
  const followUpNeeded = readBooleanField(body, "followUpNeeded");
  const bookingScheduled = readBooleanField(body, "bookingScheduled");
  const alreadySpokeWithConsultant = readBooleanField(
    body,
    "alreadySpokeWithConsultant"
  );
  const notes = readStringField(body, "notes");

  if (!summary) {
    throw new Error("summary is required");
  }

  const callLog = await findRelevantCallLog(context);
  const now = new Date();
  const mappedOutcome = mapToolOutcomeToCallOutcome(outcome);
  const mappedStatus = outcome === "NO_ANSWER" ? "NO_ANSWER" : "COMPLETED";

  const updatedCallLog = callLog
    ? await prisma.callLog.update({
        where: { id: callLog.id },
        data: {
          status: mappedStatus as any,
          outcome: mappedOutcome as any,
          summary,
          endedAt: callLog.endedAt || now,
          metadata: {
            ...asRecord(callLog.metadata),
            finalToolOutcome: {
              outcome,
              summary,
              nextStep: nextStep || null,
              followUpNeeded,
              bookingScheduled,
              alreadySpokeWithConsultant,
              notes: notes || null,
              provider: context.provider,
              providerCallId: context.providerCallId || null,
              finalizedAt: now.toISOString(),
            },
          },
        },
      })
    : null;

  await recordLeadTimelineEvent({
    workspaceId: context.workspaceId,
    leadId: context.leadId,
    type: "CALL_SUMMARIZED",
    source: getToolSource(context.provider),
    summary,
    callLogId: updatedCallLog?.id || null,
    occurredAt: now,
    details: {
      outcome,
      mappedOutcome,
      nextStep: nextStep || null,
      followUpNeeded,
      bookingScheduled,
      alreadySpokeWithConsultant,
      notes: notes || null,
      providerCallId: context.providerCallId || null,
    },
  });

  const leadStatus = alreadySpokeWithConsultant
    ? "QUALIFIED"
    : mapCallOutcomeToLeadStatus(outcome, bookingScheduled);
  if (leadStatus) {
    await prisma.lead.update({
      where: { id: context.leadId },
      data: { status: leadStatus as any },
    });

    await touchLeadAutomationState({
      workspaceId: context.workspaceId,
      leadId: context.leadId,
      status: mapLeadStatusToAutomationStatus(leadStatus),
      patch: {
        replyRequired: Boolean(followUpNeeded),
        lastAiDecision: {
          source: getToolSource(context.provider),
          tool: "finalizeAiCallOutcome",
          outcome,
          nextStep: nextStep || null,
          alreadySpokeWithConsultant,
        },
      },
    });
  }

  await refreshLeadMemory({
    workspaceId: context.workspaceId,
    leadId: context.leadId,
    mode: "light",
  });

  await evaluateAndApplyLeadRouting({
    workspaceId: context.workspaceId,
    leadId: context.leadId,
    trigger: "AI_CALL_FINALIZED",
    reason: alreadySpokeWithConsultant
      ? "already_spoke_with_consultant"
      : "voice_tool_finalized",
  }).catch(() => null);

  return {
    success: true,
    outcome,
    callLogId: updatedCallLog?.id || null,
    leadStatus: leadStatus || null,
    message: "Call outcome finalized successfully.",
  };
}

async function getVoiceArchitecture(workspaceId: string) {
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { metadata: true },
  });

  return getWorkspaceAgentArchitecture(workspace?.metadata).vapiVoice;
}

async function findRelevantCallLog(context: ToolContext) {
  if (context.providerCallId) {
    const callLog = await prisma.callLog.findFirst({
      where: {
        providerCallId: context.providerCallId,
        leadId: context.leadId,
        lead: {
          workspaceId: context.workspaceId,
        },
      },
    });
    if (callLog) {
      return callLog;
    }
  }

  return prisma.callLog.findFirst({
    where: {
      leadId: context.leadId,
      lead: {
        workspaceId: context.workspaceId,
      },
      provider: context.provider,
    },
    orderBy: { createdAt: "desc" },
  });
}

type ToolContext = {
  workspaceId: string;
  leadId: string;
  provider: AICallingProvider;
  providerCallId: string | null;
};

function readToolContext(body: unknown): ToolContext {
  const workspaceId = readStringField(body, "workspaceId");
  const leadId = readStringField(body, "leadId");
  if (!workspaceId || !leadId) {
    throw new Error("workspaceId and leadId are required");
  }

  return {
    workspaceId,
    leadId,
    provider: normalizeAICallingProvider(readStringField(body, "provider")),
    providerCallId:
      readStringField(body, "providerCallId") ||
      readStringField(body, "callId") ||
      null,
  };
}

async function readVerifiedToolContext(body: unknown): Promise<ToolContext> {
  const context = readToolContext(body);
  await assertLeadBelongsToWorkspace(context.workspaceId, context.leadId);
  return context;
}

function getAuthHeader(req: NextRequest) {
  return (
    req.headers.get("authorization") ||
    req.headers.get("x-ai-calling-secret") ||
    req.headers.get("x-vapi-secret") ||
    req.headers.get("x-bolna-secret")
  );
}

function normalizeMaxResults(value: unknown) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return 3;
  }

  return Math.max(1, Math.min(3, Math.round(numeric)));
}

function readStringField(body: unknown, key: string) {
  const value = readUnknownField(body, key);
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed || trimmed.startsWith("%(")) {
      return "";
    }
    return trimmed;
  }
  return "";
}

function readNumberField(body: unknown, key: string) {
  const value = readUnknownField(body, key);
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : undefined;
}

function readBooleanField(body: unknown, key: string) {
  const value = readUnknownField(body, key);
  if (typeof value === "boolean") {
    return value;
  }
  if (typeof value === "string") {
    if (value.toLowerCase() === "true") return true;
    if (value.toLowerCase() === "false") return false;
  }
  return false;
}

function readStringArrayField(body: unknown, key: string) {
  const value = readUnknownField(body, key);
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed || trimmed.startsWith("%(")) {
      return [];
    }
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => String(item).trim()).filter(Boolean);
      }
    } catch {
      return trimmed.split(",").map((item) => item.trim()).filter(Boolean);
    }
  }
  return [];
}

function readUnknownField(body: unknown, key: string) {
  const record = asRecord(body);
  return record ? record[key] : undefined;
}

function asRecord(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function getBookingSource(provider: AICallingProvider): "VAPI" | "BOLNA" {
  return provider === "BOLNA" ? "BOLNA" : "VAPI";
}

function getToolSource(provider: AICallingProvider) {
  return provider === "BOLNA" ? "BOLNA_TOOL" : "VAPI_TOOL";
}

function getProviderLabel(provider: AICallingProvider) {
  return provider === "BOLNA" ? "Bolna" : "Vapi";
}

function mapHandoffReason(reason: string) {
  switch (reason) {
    case "low_confidence":
      return "LOW_CONFIDENCE";
    case "compliance_risk":
      return "COMPLIANCE_RISK";
    case "high_value_lead":
      return "HIGH_VALUE_LEAD";
    case "customer_requested_human":
      return "CUSTOMER_REQUESTED_HUMAN";
    default:
      return "LOW_CONFIDENCE";
  }
}

function normalizeOutcome(value: string) {
  const normalized = value.toUpperCase();
  if (
    [
      "BOOKED",
      "INTERESTED",
      "NOT_INTERESTED",
      "CALLBACK_REQUESTED",
      "VOICEMAIL",
      "NO_ANSWER",
      "UNRESOLVED",
    ].includes(normalized)
  ) {
    return normalized;
  }
  return "UNRESOLVED";
}

function mapToolOutcomeToCallOutcome(outcome: string) {
  switch (outcome) {
    case "BOOKED":
    case "INTERESTED":
    case "NOT_INTERESTED":
    case "CALLBACK_REQUESTED":
    case "VOICEMAIL":
      return outcome;
    case "NO_ANSWER":
      return "VOICEMAIL";
    default:
      return null;
  }
}

function mapCallOutcomeToLeadStatus(outcome: string, bookingScheduled: boolean) {
  if (bookingScheduled || outcome === "BOOKED") return "BOOKED";
  if (outcome === "INTERESTED" || outcome === "CALLBACK_REQUESTED") {
    return "INTERESTED";
  }
  if (outcome === "NOT_INTERESTED") return "NOT_INTERESTED";
  return null;
}

function mapLeadStatusToAutomationStatus(status: string) {
  switch (status) {
    case "BOOKED":
    case "CONVERTED":
      return "COMPLETED";
    case "NOT_INTERESTED":
    case "LOST":
      return "STOPPED";
    default:
      return "ACTIVE";
  }
}
